const fs = require("fs");
const path = require("path");
const config = require("../config/config");
const browserService = require("./browser");
const tokenStore = require("./tokenStore");
const productQuery = require("../models/productQuery");
const proxyService = require("./proxyService");

/**
 * Turn Set-Cookie header value(s) into a single Cookie request header.
 * Removes newlines (invalid in fetch) and strips attributes (domain, path, expires, …).
 */
function cookieHeaderFromSetCookie(input) {
  if (input == null || input === "") return "";
  const chunks = Array.isArray(input) ? input : [input];
  const pairs = [];
  for (const chunk of chunks) {
    const text = String(chunk)
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n")
      .trim();
    if (!text) continue;
    for (const line of text.split("\n")) {
      const t = line.trim();
      if (!t || !t.includes("=")) continue;
      const nameValue = t.split(";")[0].trim();
      if (!nameValue.includes("=")) continue;
      pairs.push(nameValue);
    }
  }
  return pairs.join("; ");
}

class ApiService {
  constructor() {
    this.currentToken = null;
    this.tokenExpiryTime = null;
    this.requestCount = 0;
    this.lastRequestTime = 0;
    this.requestQueue = [];
    this.isProcessingQueue = false;
    this.activeRequests = 0;
    this.rateLimitResetTime = 0;
    this.rateLimitHistory = [];
    this.requestsSinceLastRateLimit = 0;
    /** @type {number | null} ms since epoch; null until first 429 */
    this.lastRateLimitTime = null;
  }

  /** Elapsed ms since last 429, or null if we have not been rate-limited yet */
  _msSinceLastRateLimit() {
    if (this.lastRateLimitTime == null) return null;
    return Date.now() - this.lastRateLimitTime;
  }

  /** Human-readable for logs (avoids showing ~1.7e9s when lastRateLimitTime was never set) */
  _formatSinceLastRateLimit() {
    const ms = this._msSinceLastRateLimit();
    if (ms == null) return "n/a (no 429 yet)";
    return `${Math.round(ms / 1000)}s`;
  }

  async getCurrentToken() {
    try {
      return await this._getValidToken();
    } catch (error) {
      console.error("Error getting current token:", error);
      throw error;
    }
  }

  async waitBetweenRequests() {
    const now = Date.now();

    // Check if we're in a rate limit cooldown period
    if (now < this.rateLimitResetTime) {
      const waitTime = Math.min(this.rateLimitResetTime - now, 15000); // Limit to 15 seconds max
      console.log(
        `Rate limit cooldown: waiting ${waitTime}ms before next request`
      );
      await new Promise((resolve) => setTimeout(resolve, waitTime));
      this.rateLimitResetTime = 0;
    }

    // Apply standard delay between requests
    const timeSinceLastRequest = now - this.lastRequestTime;
    if (timeSinceLastRequest < config.DELAY_BETWEEN_REQUESTS) {
      const waitTime = config.DELAY_BETWEEN_REQUESTS - timeSinceLastRequest;
      console.log(`Standard delay: waiting ${waitTime}ms before next request`);
      await new Promise((resolve) => setTimeout(resolve, waitTime));
    }

    this.lastRequestTime = Date.now();
  }

  async processRequestQueue() {
    if (this.isProcessingQueue || this.requestQueue.length === 0) {
      return;
    }

    this.isProcessingQueue = true;

    try {
      while (this.requestQueue.length > 0) {
        // Check if we've reached the maximum number of parallel requests
        if (this.activeRequests >= config.PARALLEL_REQUESTS) {
          console.log(
            `\n🔄 Maximum parallel requests (${config.PARALLEL_REQUESTS}) reached, waiting...`
          );
          await new Promise((resolve) => setTimeout(resolve, 1000));
          continue;
        }

        const { query, variables, resolve, reject } = this.requestQueue.shift();
        this.activeRequests++;

        console.log(
          `\n🔄 Processing request (${this.activeRequests} active requests)`
        );
        const startTime = Date.now();

        // Process this request asynchronously
        this._processRequest(query, variables, resolve, reject)
          .catch((error) => {
            console.error("Error processing request:", error);
            reject(error);
          })
          .finally(() => {
            this.activeRequests--;
            const endTime = Date.now();
            console.log(
              `\n✅ Request completed in ${endTime - startTime}ms (${
                this.activeRequests
              } active requests remaining)`
            );
            // Continue processing the queue
            setImmediate(() => this.processRequestQueue());
          });
      }
    } finally {
      this.isProcessingQueue = false;
    }
  }

  async _processRequest(query, variables, resolve, reject) {
    try {
      await this.waitBetweenRequests();
      const result = await this._makeGraphQLRequest(query, variables);
      resolve(result);
    } catch (error) {
      reject(error);
    }
  }

  async makeGraphQLRequest(query, variables = {}) {
    return new Promise((resolve, reject) => {
      this.requestQueue.push({ query, variables, resolve, reject });
      this.processRequestQueue();
    });
  }

  async _makeGraphQLRequest(query, variables = {}) {
    let retries = 0;
    const maxRetries = config.MAX_RETRIES;

    while (retries < maxRetries) {
      try {
        const token = await this._getValidToken();
        if (!token) {
          throw new Error("No valid token available");
        }

        // Update request metrics
        this.requestCount++;
        this.requestsSinceLastRateLimit++;
        const timeSinceLastRateLimit = this._msSinceLastRateLimit();

        console.log(
          `\n📡 Request #${this.requestCount} (attempt ${
            retries + 1
          }/${maxRetries})`
        );
        console.log(
          `📊 Metrics: ${
            this.requestsSinceLastRateLimit
          } reqs since last limit, ${
            timeSinceLastRateLimit == null
              ? "n/a"
              : `${Math.round(timeSinceLastRateLimit / 1000)}s`
          } since last 429`
        );

        const headers = {
          "Content-Type": "application/json",
          Authorization: token,
          ...config.DEFAULT_HEADERS,
        };

        // Get next proxy from rotation
        const proxy = proxyService.getNextProxy();
        const fetchOptions = {
          method: "POST",
          headers,
          body: JSON.stringify({
            query,
            variables,
          }),
        };

        // Add SOCKS4 proxy configuration if available
        if (proxy && proxy.agent) {
          fetchOptions.agent = proxy.agent;
        }

        const response = await fetch(config.GRAPHQL_URL, fetchOptions);

        // Handle non-OK responses
        if (!response.ok) {
          const errorText = await response.text();

          if (response.status === 401 || response.status === 403) {
            console.log("🔑 Authentication error, refreshing token...");
            await this._refreshToken();
            retries++;
            continue;
          }

          if (response.status === 429) {
            // Update rate limit metrics
            this.lastRateLimitTime = Date.now();
            this.rateLimitHistory.push({
              timestamp: new Date().toISOString(),
              requestsSinceLastLimit: this.requestsSinceLastRateLimit,
              timeSinceLastLimit: timeSinceLastRateLimit,
              retryCount: retries,
            });

            if (this.rateLimitHistory.length > 10) {
              this.rateLimitHistory.shift();
            }

            console.log("\n📊 Rate Limit Stats:");
            console.log(
              `- Requests before limit: ${this.requestsSinceLastRateLimit}`
            );
            console.log(
              `- Time before limit: ${Math.round(
                timeSinceLastRateLimit / 1000
              )}s`
            );
            console.log(
              `- Avg requests between limits: ${Math.round(
                this.rateLimitHistory.reduce(
                  (acc, curr) => acc + curr.requestsSinceLastLimit,
                  0
                ) / this.rateLimitHistory.length
              )}`
            );
            console.log(
              `- Avg time between limits: ${Math.round(
                this.rateLimitHistory.reduce(
                  (acc, curr) => acc + curr.timeSinceLastLimit,
                  0
                ) /
                  this.rateLimitHistory.length /
                  1000
              )}s`
            );

            this.requestsSinceLastRateLimit = 0;

            const retryAfter = Math.min(
              parseInt(response.headers.get("retry-after")) ||
                config.RATE_LIMIT_WAIT_TIME / 1000,
              config.RATE_LIMIT_WAIT_TIME / 1000
            );
            console.log(`⚠️ Rate limited, waiting ${retryAfter}s...`);
            this.rateLimitResetTime = Date.now() + retryAfter * 1000;
            await new Promise((resolve) =>
              setTimeout(resolve, retryAfter * 1000)
            );
            retries++;
            continue;
          }

          throw new Error(`HTTP error ${response.status}: ${errorText}`);
        }

        const data = await response.json();

        // Check for GraphQL errors
        if (data.errors) {
          const authError = data.errors.find(
            (error) =>
              error.message.includes("unauthorized") ||
              error.message.includes("authentication") ||
              error.message.includes("token") ||
              error.message.includes("expired") ||
              error.message.includes("invalid token")
          );

          if (authError) {
            console.log(
              "🔑 Authentication error in response, refreshing token..."
            );
            await this._refreshToken();
            retries++;
            continue;
          }

          const rateLimitError = data.errors.find(
            (error) =>
              error.message.includes("rate limit") ||
              error.message.includes("too many requests") ||
              error.message.includes("429")
          );

          if (rateLimitError) {
            console.log("⚠️ Rate limit detected in response");
            const retryAfter = config.RATE_LIMIT_WAIT_TIME / 1000;
            this.rateLimitResetTime = Date.now() + retryAfter * 1000;
            await new Promise((resolve) =>
              setTimeout(resolve, retryAfter * 1000)
            );
            retries++;
            continue;
          }

          // Check for non-nullable field errors
          const nonNullableError = data.errors.find(
            (error) =>
              error.message.includes("non null type") ||
              error.message.includes("NullValueInNonNullableField") ||
              error.message.includes("was declared as a non null type")
          );

          if (nonNullableError) {
            console.log(
              "ℹ️ Non-nullable field error detected, returning partial data"
            );
            return data; // Return partial data instead of throwing error
          }

          throw new Error(`GraphQL error: ${data.errors[0].message}`);
        }

        return data;
      } catch (error) {
        console.error(
          `❌ Request failed (attempt ${retries + 1}/${maxRetries}):`,
          error.message
        );

        if (retries === maxRetries - 1) {
          throw error;
        }

        const delay = Math.min(1000 * Math.pow(2, retries), 3000);
        console.log(`⏳ Waiting ${delay}ms before retry...`);
        await new Promise((resolve) => setTimeout(resolve, delay));
        retries++;
      }
    }
  }

  async fetchProductDetails(productId) {
    const variables = { productId: parseInt(productId) };

    try {
      const response = await this.makeGraphQLRequest(productQuery, variables);

      // Check if we have a valid product
      if (!response?.data?.productPage?.product) {
        return null;
      }

      const rawProduct = response.data.productPage.product;

      // Handle partial data - if some fields are null, set them to default values
      const processedProduct = {
        id: response?.data?.productPage?.product?.id ?? productId,
        title: response?.data?.productPage?.product?.title ?? "Unknown Product",
        description: response?.data?.productPage?.product?.description ?? "",
        shortDescription:
          response?.data?.productPage?.product?.shortDescription ?? "",
        rating: response?.data?.productPage?.product?.rating ?? 0,
        ordersQuantity:
          response?.data?.productPage?.product?.ordersQuantity ?? 0,
        feedbackQuantity:
          response?.data?.productPage?.product?.feedbackQuantity ?? 0,
        minFullPrice: response?.data?.productPage?.product?.minFullPrice ?? 0,
        minSellPrice: response?.data?.productPage?.product?.minSellPrice ?? 0,
        favorite: response?.data?.productPage?.product?.favorite ?? false,
        attributes: response?.data?.productPage?.product?.attributes ?? [],

        category: {
          id: response?.data?.productPage?.product?.category?.id ?? null,
          title:
            response?.data?.productPage?.product?.category?.title ?? "Unknown",
          parentList:
            response?.data?.productPage?.product?.category?.parentList ?? [],
        },

        characteristics:
          response?.data?.productPage?.product?.characteristics ?? [],

        skuList:
          response?.data?.productPage?.product?.skuList?.map((sku) => ({
            id: sku?.id,
            availableAmount: sku?.availableAmount ?? 0,
            skuTitle: sku?.skuTitle ?? "",
            sellPrice: sku?.sellPrice ?? 0,
            fullPrice: sku?.fullPrice ?? 0,
            discount: {
              discountPrice: sku?.discount?.discountPrice ?? null,
              discountAmount: sku?.discount?.discountAmount ?? null,
              priceText: sku?.discount?.priceText ?? null,
            },
            properties: sku?.properties ?? [],
            characteristicValues: sku?.characteristicValues ?? [],
          })) ?? [],

        shop: {
          id: response?.data?.productPage?.product?.shop?.id ?? null,
          title:
            response?.data?.productPage?.product?.shop?.title ?? "Unknown Shop",
          shortTitle:
            response?.data?.productPage?.product?.shop?.shortTitle ?? "",
          url: response?.data?.productPage?.product?.shop?.url ?? "",
          rating: response?.data?.productPage?.product?.shop?.rating ?? 0,
          ordersQuantity:
            response?.data?.productPage?.product?.shop?.ordersQuantity ?? 0,
          feedbackQuantity:
            response?.data?.productPage?.product?.shop?.feedbackQuantity ?? 0,
          official:
            response?.data?.productPage?.product?.shop?.official ?? false,
          seller: {
            accountId:
              response?.data?.productPage?.product?.shop?.seller?.accountId ??
              null,
            legalRecords:
              response?.data?.productPage?.product?.shop?.seller
                ?.legalRecords ?? [],
          },
        },

        originality:
          response?.data?.productPage?.originality?.isOriginal ?? false,

        actions: (response?.data?.productPage?.actions ?? []).map((action) => ({
          location: action?.location,
          type: action?.type,
          text: action?.text ?? null,
        })),
      };

      return processedProduct;
    } catch (error) {
      return null;
    }
  }

  async searchProducts(searchText = "noutbuk", offset = 0, limit = 20) {
    const query = `
      query getMakeSearch($queryInput: MakeSearchQueryInput!) {
        makeSearch(query: $queryInput) {
          items {
            catalogCard {
              id
            }
          }
        }
      }
    `;

    const variables = {
      queryInput: {
        text: searchText,
        showAdultContent: "NONE",
        filters: [],
        sort: "BY_RELEVANCE_DESC",
        pagination: { offset, limit },
        correctQuery: true,
        getFastCategories: true,
        fastCategoriesLimit: 11,
        fastCategoriesLevelOffset: 2,
        getPromotionItems: true,
        getFastFacets: false,
        fastFacetsLimit: 0,
      },
    };

    try {
      const response = await this.makeGraphQLRequest(query, variables);
      return response?.data?.makeSearch || null;
    } catch (error) {
      console.error(`Error searching products:`, error.message);
      return null;
    }
  }

  async _getValidToken() {
    try {
      // Check if we have a cached token that's still valid
      // Add a 5-minute buffer to ensure we refresh before actual expiration
      const bufferTime = 5 * 60 * 1000; // 5 minutes in milliseconds
      if (
        this.currentToken &&
        this.tokenExpiryTime &&
        Date.now() < this.tokenExpiryTime - bufferTime
      ) {
        return this.currentToken;
      }

      const tokenData = await tokenStore.loadTokenPayload();
      if (tokenData?.token && tokenData.expiresAt) {
        try {
          const expiryTime = new Date(tokenData.expiresAt).getTime();
          if (Date.now() < expiryTime - bufferTime) {
            this.currentToken = tokenData.token;
            this.tokenExpiryTime = expiryTime;
            console.log(
              "Using token from store, expires in",
              Math.round((expiryTime - Date.now()) / 60000),
              "minutes"
            );
            return this.currentToken;
          }
          console.log(
            "Token from store is expired or will expire soon, refreshing..."
          );
        } catch (error) {
          console.error("Error reading token store:", error.message);
        }
      }

      // If we get here, we need to refresh the token
      return await this._refreshToken();
    } catch (error) {
      console.error("Error getting valid token:", error);
      return await this._refreshToken();
    }
  }

  async _refreshToken() {
    console.log("Refreshing token...");
    try {
      await tokenStore.invalidate();

      // Initialize browser and extract a fresh token
      await browserService.initBrowser();
      const { token, cookies } = await browserService.extractFreshToken();
      await browserService.cleanup();

      if (!token) {
        throw new Error("Failed to extract a valid token");
      }

      // Update our cached token
      this.currentToken = token;

      // Set expiry time (1 hour from now)
      this.tokenExpiryTime = Date.now() + 60 * 60 * 1000;

      console.log("Token refreshed successfully");
      return token;
    } catch (error) {
      console.error("Error refreshing token:", error);

      // Try one more time with a delay
      try {
        console.log("Retrying token refresh after delay...");
        await new Promise((resolve) => setTimeout(resolve, 5000));

        await browserService.initBrowser();
        const { token } = await browserService.extractFreshToken();
        await browserService.cleanup();

        if (!token) {
          throw new Error("Failed to extract a valid token on retry");
        }

        this.currentToken = token;
        this.tokenExpiryTime = Date.now() + 60 * 60 * 1000;

        console.log("Token refreshed successfully on retry");
        return token;
      } catch (retryError) {
        console.error("Error refreshing token on retry:", retryError);
        throw new Error(
          "Failed to refresh token after retry: " + retryError.message
        );
      }
    }
  }

  async getAllCategoryProductIds(categoryId, searchType = "category") {
    try {
      console.log(`🔍 Getting product IDs for ${searchType}:`, categoryId);

      // Initialize browser and get fresh session
      await browserService.initBrowser();
      const { token, cookies } = await browserService.extractFreshToken();
      await browserService.cleanup();

      if (!token) {
        throw new Error("Failed to get valid token");
      }

      const formattedCookies = cookieHeaderFromSetCookie(cookies);

      const limit = 100; // Items per request
      let offset = 0;
      let allProductIds = [];
      let hasMoreItems = true;
      let activeRequests = 0;
      const maxParallelRequests = 3;
      let batchCount = 0;

      while (hasMoreItems) {
        // Wait if we have too many active requests
        while (activeRequests >= maxParallelRequests) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
        }

        // Log batch progress
        batchCount++;
        console.log(`\n📦 Processing batch ${batchCount}...`);
        console.log(`📊 Current Metrics:`);
        console.log(`- Total requests: ${this.requestCount}`);
        console.log(
          `- Requests since last rate limit: ${this.requestsSinceLastRateLimit}`
        );
        console.log(
          `- Time since last rate limit (429): ${this._formatSinceLastRateLimit()}`
        );
        console.log(
          `- Active requests: ${activeRequests}/${maxParallelRequests}`
        );
        console.log(`- Current offset: ${offset}`);
        console.log(`- Total IDs collected: ${allProductIds.length}`);

        // Create parallel requests
        const parallelRequests = [];
        for (let i = 0; i < maxParallelRequests && hasMoreItems; i++) {
          const currentOffset = offset + i * limit;
          parallelRequests.push(
            this._fetchProductIdsBatch(
              categoryId,
              token,
              formattedCookies,
              currentOffset,
              limit,
              searchType
            )
          );
          activeRequests++;
        }

        // Wait for all parallel requests to complete
        const results = await Promise.all(parallelRequests);
        activeRequests -= results.length;

        // Process results
        for (const result of results) {
          if (result.length < limit) {
            hasMoreItems = false; // This was the last batch
          }
          allProductIds = [...allProductIds, ...result];
          offset += limit;
        }

        // Log batch completion
        console.log(`\n✅ Batch ${batchCount} completed:`);
        console.log(
          `- New IDs collected: ${results.reduce(
            (acc, curr) => acc + curr.length,
            0
          )}`
        );
        console.log(`- Total IDs so far: ${allProductIds.length}`);
        console.log(`- Has more items: ${hasMoreItems}`);

        if (hasMoreItems) {
          console.log(`⏳ Fetching next batch from offset ${offset}...`);
        }
      }

      // Log final statistics
      console.log("\n📊 Final Statistics:");
      console.log(`Total batches processed: ${batchCount}`);
      console.log(`Total requests made: ${this.requestCount}`);
      console.log(`Total items found: ${allProductIds.length}`);
      console.log(`Rate limit events: ${this.rateLimitHistory.length}`);
      if (this.rateLimitHistory.length > 0) {
        console.log(
          `Average requests between limits: ${Math.round(
            this.rateLimitHistory.reduce(
              (acc, curr) => acc + curr.requestsSinceLastLimit,
              0
            ) / this.rateLimitHistory.length
          )}`
        );
        console.log(
          `Average time between limits: ${Math.round(
            this.rateLimitHistory.reduce(
              (acc, curr) => acc + curr.timeSinceLastLimit,
              0
            ) /
              this.rateLimitHistory.length /
              1000
          )}s`
        );
      }
      console.log(
        `First 5 product IDs: ${allProductIds.slice(0, 5).join(", ")}`
      );
      console.log(`Last 5 product IDs: ${allProductIds.slice(-5).join(", ")}`);
      console.log(
        `\n✅ Found ${allProductIds.length} product IDs for ${searchType} ${categoryId}`
      );

      return allProductIds;
    } catch (error) {
      console.error(`❌ Error getting ${searchType} product IDs:`, error);
      if (error.response) {
        console.error("Response details:", {
          status: error.response.status,
          headers: error.response.headers,
          data: error.response.data,
        });
      }
      throw error;
    }
  }

  async _fetchProductIdsBatch(
    categoryId,
    token,
    cookies,
    offset,
    limit,
    searchType = "category",
    retryCount = 0
  ) {
    try {
      // Update request metrics
      this.requestCount++;
      this.requestsSinceLastRateLimit++;
      const timeSinceLastRateLimit = this._msSinceLastRateLimit();

      console.log(
        `\n📡 Batch request #${this.requestCount} (offset ${offset})`
      );
      console.log(
        `📊 Metrics: ${
          this.requestsSinceLastRateLimit
        } reqs since last limit, ${
          timeSinceLastRateLimit == null
            ? "n/a"
            : `${Math.round(timeSinceLastRateLimit / 1000)}s`
        } since last 429`
      );

      // Add random jitter to base delay
      const baseDelay = config.DELAY_BETWEEN_REQUESTS || 1000;
      const jitter = Math.random() * 500;
      const delay = baseDelay * Math.pow(2, retryCount) + jitter;
      await new Promise((resolve) => setTimeout(resolve, delay));

      // Only validate and convert to number if it's a category search
      let searchValue;
      if (searchType === "category") {
        const numericCategoryId = parseInt(categoryId, 10);
        if (isNaN(numericCategoryId)) {
          throw new Error(`Invalid category ID: ${categoryId}`);
        }
        searchValue = numericCategoryId;
      } else {
        // For text searches, use the value as is
        searchValue = categoryId;
      }

      const query = {
        operationName: "getMakeSearch",
        variables: {
          queryInput: {
            ...(searchType === "category"
              ? { categoryId: searchValue }
              : { text: searchValue }),
            showAdultContent: "TRUE",
            filters: [],
            sort: "BY_RELEVANCE_DESC",
            pagination: {
              offset: offset,
              limit: limit,
            },
            correctQuery: false,
            getFastCategories: true,
            fastCategoriesLimit: 11,
            fastCategoriesLevelOffset: 2,
            getPromotionItems: true,
            getFastFacets: false,
            fastFacetsLimit: 0,
          },
        },
        query: `query getMakeSearch($queryInput: MakeSearchQueryInput!) {
          makeSearch(query: $queryInput) {
            items {
              catalogCard {
                productId
                __typename
              }
              __typename
            }
            __typename
          }
        }`,
      };

      const formattedCookies = cookieHeaderFromSetCookie(cookies);

      const headers = {
        ...config.DEFAULT_HEADERS,
        Authorization: token,
      };

      // Only add Cookie header if we have cookies
      if (formattedCookies) {
        headers.Cookie = formattedCookies;
      }

      const response = await fetch(config.GRAPHQL_URL, {
        method: "POST",
        headers,
        body: JSON.stringify({
          query: query.query,
          variables: query.variables,
        }),
      });

      // Handle rate limiting with exponential backoff and random jitter
      if (response.status === 429) {
        // Update rate limit metrics
        this.lastRateLimitTime = Date.now();
        this.rateLimitHistory.push({
          timestamp: new Date().toISOString(),
          requestsSinceLastLimit: this.requestsSinceLastRateLimit,
          timeSinceLastLimit: timeSinceLastRateLimit,
          offset: offset,
          retryCount: retryCount,
        });

        if (this.rateLimitHistory.length > 10) {
          this.rateLimitHistory.shift();
        }

        console.log("\n📊 Rate Limit Stats:");
        console.log(
          `- Requests before limit: ${this.requestsSinceLastRateLimit}`
        );
        console.log(
          `- Time before limit: ${Math.round(timeSinceLastRateLimit / 1000)}s`
        );
        console.log(
          `- Avg requests between limits: ${Math.round(
            this.rateLimitHistory.reduce(
              (acc, curr) => acc + curr.requestsSinceLastLimit,
              0
            ) / this.rateLimitHistory.length
          )}`
        );
        console.log(
          `- Avg time between limits: ${Math.round(
            this.rateLimitHistory.reduce(
              (acc, curr) => acc + curr.timeSinceLastLimit,
              0
            ) /
              this.rateLimitHistory.length /
              1000
          )}s`
        );

        this.requestsSinceLastRateLimit = 0;

        const retryAfter = parseInt(response.headers.get("retry-after")) || 30;
        const jitter = Math.random() * 1000;
        const waitTime = retryAfter * 1000 * Math.pow(2, retryCount) + jitter;
        console.log(
          `⚠️ Rate limited, waiting ${Math.round(waitTime / 1000)}s...`
        );
        await new Promise((resolve) => setTimeout(resolve, waitTime));

        return this._fetchProductIdsBatch(
          categoryId,
          token,
          cookies,
          offset,
          limit,
          searchType,
          retryCount + 1
        );
      }

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP error ${response.status}: ${errorText}`);
      }

      const data = await response.json();

      // Save the full response to a file
      const responseDir = path.join(__dirname, "..", "..", "responses");
      if (!fs.existsSync(responseDir)) {
        fs.mkdirSync(responseDir, { recursive: true });
      }

      const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
      const responseFile = path.join(
        responseDir,
        `${searchType}_${categoryId}_offset_${offset}_${timestamp}.json`
      );

      fs.writeFileSync(
        responseFile,
        JSON.stringify(
          {
            query,
            response: data,
            timestamp: new Date().toISOString(),
            offset,
            limit,
            searchType,
            searchValue: categoryId,
            retryCount,
            jitter: Math.round(jitter),
            requestMetrics: {
              totalRequests: this.requestCount,
              requestsSinceLastRateLimit: this.requestsSinceLastRateLimit,
              timeSinceLastRateLimit: timeSinceLastRateLimit,
              rateLimitHistory: this.rateLimitHistory,
            },
          },
          null,
          2
        )
      );

      console.log(`\n💾 Saved full response to ${responseFile}`);

      if (!data?.data?.makeSearch?.items) {
        if (data.errors) {
          console.error("GraphQL Errors:", data.errors);
        }
        if (data.extensions?.valueCompletion) {
          console.error(
            "Value Completion Errors:",
            data.extensions.valueCompletion
          );
        }
        // Return empty array instead of throwing error
        console.log(
          `⚠️ No items found for offset ${offset}, returning empty array`
        );
        return [];
      }

      // Extract just the IDs
      return data.data.makeSearch.items
        .map((item) => item.catalogCard?.productId)
        .filter((id) => id !== undefined);
    } catch (error) {
      console.error(`❌ Batch error at offset ${offset}:`, error.message);

      if (
        retryCount < 3 &&
        (error.message.includes("ECONNRESET") ||
          error.message.includes("ETIMEDOUT") ||
          error.message.includes("socket hang up"))
      ) {
        const jitter = Math.random() * 2000;
        const retryDelay = 1000 * Math.pow(2, retryCount) + jitter;
        console.log(`🔄 Retrying after ${Math.round(retryDelay / 1000)}s...`);
        await new Promise((resolve) => setTimeout(resolve, retryDelay));

        return this._fetchProductIdsBatch(
          categoryId,
          token,
          cookies,
          offset,
          limit,
          searchType,
          retryCount + 1
        );
      }

      throw error;
    }
  }
}

module.exports = new ApiService();
