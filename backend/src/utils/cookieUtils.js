/**
 * Cookie Utilities
 *
 * This module provides functionality for managing cookies for different proxies.
 * Implementation details will be added once good proxies are available.
 */

const fs = require("fs");
const path = require("path");
const config = require("../config/proxyConfig");

class CookieManager {
  constructor() {
    this.cookies = new Map(); // Map of proxy ID to cookies
    this.cookieFilePath = path.join(
      __dirname,
      "..",
      "..",
      "data",
      "cookies.json"
    );
    this.cookieExpiryTime = 3600000; // 1 hour in milliseconds
    this.loadCookies();
  }

  /**
   * Load cookies from file
   */
  loadCookies() {
    try {
      if (fs.existsSync(this.cookieFilePath)) {
        const data = JSON.parse(fs.readFileSync(this.cookieFilePath, "utf8"));

        // Filter out expired cookies
        const now = Date.now();
        for (const [proxyId, cookieData] of Object.entries(data)) {
          if (cookieData.expiryTime && cookieData.expiryTime > now) {
            this.cookies.set(proxyId, cookieData);
          }
        }

        console.log(`Loaded ${this.cookies.size} valid cookie sets from file`);
      }
    } catch (error) {
      console.error("Error loading cookies:", error.message);
    }
  }

  /**
   * Save cookies to file
   */
  saveCookies() {
    try {
      const dir = path.dirname(this.cookieFilePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      const cookieData = {};
      for (const [proxyId, data] of this.cookies.entries()) {
        cookieData[proxyId] = data;
      }

      fs.writeFileSync(
        this.cookieFilePath,
        JSON.stringify(cookieData, null, 2)
      );
      console.log(`Saved ${this.cookies.size} cookie sets to file`);
    } catch (error) {
      console.error("Error saving cookies:", error.message);
    }
  }

  /**
   * Get cookies for a specific proxy
   * @param {Object} proxy - The proxy object
   * @returns {Object|null} The cookies for the proxy or null if not found/expired
   */
  getCookies(proxy) {
    if (!proxy) return null;

    const proxyId = this.getProxyId(proxy);
    const cookieData = this.cookies.get(proxyId);

    if (!cookieData) {
      console.log(`No cookies found for proxy ${proxyId}`);
      return null;
    }

    // Check if cookies are expired
    if (cookieData.expiryTime && Date.now() > cookieData.expiryTime) {
      console.log(`Cookies for proxy ${proxyId} have expired`);
      this.cookies.delete(proxyId);
      this.saveCookies();
      return null;
    }

    return cookieData.cookies;
  }

  /**
   * Set cookies for a specific proxy
   * @param {Object} proxy - The proxy object
   * @param {Object} cookies - The cookies to set
   * @param {number} expiryTime - Optional expiry time in milliseconds
   */
  setCookies(proxy, cookies, expiryTime) {
    if (!proxy || !cookies) return;

    const proxyId = this.getProxyId(proxy);
    const expiry = expiryTime || Date.now() + this.cookieExpiryTime;

    this.cookies.set(proxyId, {
      cookies,
      expiryTime: expiry,
      lastUpdated: Date.now(),
    });

    console.log(
      `Set cookies for proxy ${proxyId}, expires in ${
        (expiry - Date.now()) / 60000
      } minutes`
    );
    this.saveCookies();
  }

  /**
   * Clear cookies for a specific proxy
   * @param {Object} proxy - The proxy object
   */
  clearCookies(proxy) {
    if (!proxy) return;

    const proxyId = this.getProxyId(proxy);
    this.cookies.delete(proxyId);
    console.log(`Cleared cookies for proxy ${proxyId}`);
    this.saveCookies();
  }

  /**
   * Clear all cookies
   */
  clearAllCookies() {
    this.cookies.clear();
    console.log("Cleared all cookies");
    this.saveCookies();
  }

  /**
   * Get a unique ID for a proxy
   * @param {Object} proxy - The proxy object
   * @returns {string} A unique ID for the proxy
   */
  getProxyId(proxy) {
    return `${proxy.host}:${proxy.port}`;
  }

  /**
   * Get cookie statistics
   * @returns {Object} Statistics about cookie usage
   */
  getStats() {
    const now = Date.now();
    const expiredCount = Array.from(this.cookies.values()).filter(
      (data) => data.expiryTime && data.expiryTime <= now
    ).length;

    return {
      totalCookieSets: this.cookies.size,
      expiredCookieSets: expiredCount,
      validCookieSets: this.cookies.size - expiredCount,
    };
  }
}

// Export a singleton instance
module.exports = new CookieManager();
