const puppeteer = require("puppeteer-extra");
const StealthPlugin = require("puppeteer-extra-plugin-stealth");
const config = require("../config/config");
const { resolveChromeExecutable } = require("../utils/resolveChromeExecutable");
const fs = require("fs");
const path = require("path");
const tokenStore = require("./tokenStore");

// Add stealth plugin
puppeteer.use(StealthPlugin());

class BrowserService {
  constructor() {
    this.browser = null;
    this.page = null;
  }

  async initBrowser() {
    try {
      const executablePath = resolveChromeExecutable();
      if (!executablePath) {
        throw new Error(
          "Chrome/Chromium not found for puppeteer-core. Install Google Chrome or Microsoft Edge, " +
            "or set PUPPETEER_EXECUTABLE_PATH to the full path of chrome.exe (or msedge.exe)."
        );
      }

      console.log(`🌐 Launching browser: ${executablePath}`);

      this.browser = await puppeteer.launch({
        executablePath,
        ...config.BROWSER_OPTIONS,
        protocolTimeout: 60000,
        timeout: 60000,
        defaultViewport: { width: 1920, height: 1080 },
      });

      this.page = await this.browser.newPage();
      await this.page.setUserAgent(config.DEFAULT_HEADERS["User-Agent"]);
      this.page.setDefaultNavigationTimeout(60000);
      await this.page.setRequestInterception(true);
      await this.page.setViewport({ width: 1920, height: 1080 });

      return this.page;
    } catch (error) {
      console.error("❌ Error initializing browser:", error);
      throw error;
    }
  }

  async extractFreshToken() {
    try {
      console.log("🔍 Starting token extraction process...");
      let token = null;
      let cookies = null;
      let allCookies = null;
      let tokenFound = false;

      // ✅ Request listener for extracting tokens from request headers
      this.page.on("request", async (request) => {
        try {
          const url = request.url();

          if (url.includes("graphql.uzum.uz") && request.method() === "POST") {
            const headers = request.headers();
            if (headers.authorization?.startsWith("Bearer ")) {
              token = headers.authorization;
              console.log("🔐 Found Authorization Header:", token);
              tokenFound = true;
            }
          }

          // 🚫 Prevent double handling or crashes
          if (!request._interceptionHandled) {
            await request.continue();
          }
        } catch (err) {
          console.error("⚠️ Interception error:", err.message);
          try {
            if (!request._interceptionHandled) {
              await request.continue(); // As a fallback
            }
          } catch (e) {
            console.error("⚠️ Double handling attempt blocked:", e.message);
          }
        }
      });

      // ✅ Response listener for extracting tokens from response bodies
      this.page.on("response", async (response) => {
        const url = response.url();
        const headers = response.headers();

        console.log(`📡 Response from ${url}: ${response.status()}`);

        if (headers["set-cookie"]) {
          cookies = headers["set-cookie"];
          console.log("🍪 Found Cookies:", cookies);
        }

        if (url.includes("graphql.uzum.uz") || url.includes("api.uzum.uz")) {
          try {
            if (headers["content-type"]?.includes("application/json")) {
              const responseBody = await response.json();
              console.log(
                "📥 Response body (truncated):",
                JSON.stringify(responseBody).substring(0, 200) + "..."
              );

              const p = responseBody.payload;
              if (responseBody.token) {
                token = `Bearer ${responseBody.token}`;
              } else if (responseBody.data?.token) {
                token = `Bearer ${responseBody.data.token}`;
              } else if (responseBody.access_token) {
                token = `Bearer ${responseBody.access_token}`;
              } else if (p?.token) {
                token = `Bearer ${p.token}`;
              } else if (p?.access_token) {
                token = `Bearer ${p.access_token}`;
              } else if (p?.accessToken) {
                token = `Bearer ${p.accessToken}`;
              }

              if (token) {
                console.log("🔐 Found token in response:", token);
                tokenFound = true;
              }
            }
          } catch (error) {
            console.log("⚠️ Could not parse response JSON:", error.message);
          }
        }
      });

      // SPAs + analytics never reach "networkidle2"; that causes 60s timeouts even when the token already arrived.
      const gotoOpts = { waitUntil: "domcontentloaded", timeout: 90000 };

      console.log(`🌍 Navigating to ${config.UZUM_URL}...`);
      await this.page.goto(config.UZUM_URL, gotoOpts);

      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const waitForTokenMs = async (maxMs, label) => {
        const start = Date.now();
        while (!tokenFound && Date.now() - start < maxMs) {
          await sleep(500);
        }
        if (tokenFound) {
          console.log(`✅ Token captured (${label}, ${Math.round(Date.now() - start)}ms)`);
        }
      };

      await waitForTokenMs(12000, "after homepage");

      // Only open a product if the homepage did not yield a token (e.g. triggers graphql.uzum.uz)
      if (!tokenFound) {
        console.log("🔗 Searching for product links...");
        const productLinks = await this.page.$$eval(
          'a[href*="/product/"]',
          (links) => links.map((link) => link.href).slice(0, 5)
        );

        if (productLinks.length > 0) {
          console.log(
            `🛍 Found ${productLinks.length} product links, visiting first one...`
          );
          await this.page.goto(productLinks[0], gotoOpts);
          await waitForTokenMs(20000, "after product page");
        }
      }

      console.log("⏳ Waiting up to 30 seconds for token (if still missing)...");
      const startWait = Date.now();
      while (!tokenFound && Date.now() - startWait < 30000) {
        await sleep(1000);
        console.log(
          `⌛ Still waiting for token... (${Math.floor(
            (Date.now() - startWait) / 1000
          )}s elapsed)`
        );
      }

      // ✅ Get all cookies
      allCookies = await this.page.cookies();
      console.log("📜 All Cookies:", allCookies);

      if (!token) {
        throw new Error("❌ Failed to capture a valid token");
      }

      const payload = {
        token,
        cookies,
        allCookies,
        timestamp: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      };
      await tokenStore.saveTokenPayload(payload);

      console.log("✅ Token and cookies successfully extracted and saved");
      return { token, cookies, allCookies };
    } catch (error) {
      console.error("❌ Error extracting token:", error);
      throw error;
    }
  }

  async cleanup() {
    try {
      if (this.page) {
        await this.page.close();
        console.log("✅ Page closed");
      }
      if (this.browser) {
        await this.browser.close();
        console.log("✅ Browser closed");
      }
    } catch (error) {
      console.error("❌ Error during cleanup:", error);
    }
  }
}

module.exports = new BrowserService();
