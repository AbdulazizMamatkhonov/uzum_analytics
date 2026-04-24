module.exports = {
  // API endpoints
  GRAPHQL_URL: "https://graphql.uzum.uz",
  UZUM_URL: "https://uzum.uz/ru/",
  TOKEN_FILE: "token.json",

  // Browser settings (puppeteer-core: set executablePath in browser.js)
  BROWSER_OPTIONS: {
    headless: false,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-accelerated-2d-canvas",
      "--disable-gpu",
      "--window-size=1920x1080",
    ],
  },

  // Request settings
  BATCH_SIZE: 20,
  DELAY_BETWEEN_REQUESTS: 750,
  PARALLEL_REQUESTS: 2,
  MAX_RETRIES: 2,
  MAX_ID: 10000000,
  MAX_CONCURRENT_BATCHES: 2,
  START_ID: 1, // Starting ID for product scraping
  RATE_LIMIT_WAIT_TIME: 5000, // Wait time in milliseconds when rate limited (15 seconds)

  // File paths
  PROGRESS_FILE: "progress.json",
  RESULTS_FILE: "results.json",

  // Headers
  DEFAULT_HEADERS: {
    "Content-Type": "application/json",
    Accept: "*/*",
    "Accept-Encoding": "gzip, deflate, br",
    "Accept-Language": "en-US,en;q=0.9",
    Connection: "keep-alive",
    Host: "graphql.uzum.uz",
    Origin: "https://uzum.uz",
    Referer: "https://uzum.uz/",
    "Sec-Fetch-Dest": "empty",
    "Sec-Fetch-Mode": "cors",
    "Sec-Fetch-Site": "same-site",
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36",
    "sec-ch-ua":
      '"Google Chrome";v="135", "Not-A.Brand";v="8", "Chromium";v="135"',
    "sec-ch-ua-mobile": "?0",
    "sec-ch-ua-platform": '"Windows"',
    "x-iid": "85a8a160-a1f7-4db8-8919-4e87cc4fc349",
    "x-context": "null",
    "apollographql-client-name": "web-customers",
    "apollographql-client-version": "1.46.0",
    baggage:
      "sentry-environment=production,sentry-release=uzum-market%401.46.0,sentry-public_key=948fdc05a99a018e8d3ab003bee4b5a3,sentry-trace_id=836f8ec1b2de4290ae82ccef60af2fb2,sentry-sample_rate=0.01,sentry-transaction=category,sentry-sampled=false",
    "sentry-trace": "836f8ec1b2de4290ae82ccef60af2fb2-8891e4446b363155-0",
  },
};
