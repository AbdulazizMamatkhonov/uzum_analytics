/**
 * Proxy Utilities
 *
 * This module provides functionality for proxy rotation and management.
 * Implementation details will be added once good proxies are available.
 */

class ProxyManager {
  constructor() {
    this.proxies = [];
    this.currentIndex = 0;
    this.lastRotationTime = Date.now();
    this.rotationInterval = 60000; // 1 minute between rotations
    this.failedProxies = new Map(); // Track failed proxies and their failure times
    this.maxFailures = 3; // Max failures before a proxy is temporarily disabled
    this.banDuration = 300000; // 5 minutes ban duration
  }

  /**
   * Initialize the proxy manager with a list of proxies
   * @param {Array} proxyList - List of proxy objects with format {host, port, username, password}
   */
  initialize(proxyList) {
    this.proxies = proxyList || [];
    console.log(
      `Initialized proxy manager with ${this.proxies.length} proxies`
    );
  }

  /**
   * Get the next proxy in the rotation
   * @returns {Object|null} The next proxy or null if no proxies available
   */
  getNextProxy() {
    if (this.proxies.length === 0) {
      console.warn("No proxies available");
      return null;
    }

    // Check if it's time to rotate
    const now = Date.now();
    if (now - this.lastRotationTime > this.rotationInterval) {
      this.rotateProxy();
    }

    // Get the current proxy
    const proxy = this.proxies[this.currentIndex];

    // Check if this proxy is banned
    if (this.isProxyBanned(proxy)) {
      console.log(
        `Proxy ${proxy.host}:${proxy.port} is banned, rotating to next proxy`
      );
      this.rotateProxy();
      return this.getNextProxy(); // Recursive call to get the next available proxy
    }

    return proxy;
  }

  /**
   * Rotate to the next proxy in the list
   */
  rotateProxy() {
    this.currentIndex = (this.currentIndex + 1) % this.proxies.length;
    this.lastRotationTime = Date.now();
    console.log(
      `Rotated to proxy ${this.currentIndex + 1}/${this.proxies.length}`
    );
  }

  /**
   * Mark a proxy as failed
   * @param {Object} proxy - The proxy that failed
   * @param {Error} error - The error that occurred
   */
  markProxyFailed(proxy, error) {
    const proxyKey = `${proxy.host}:${proxy.port}`;
    const failures = this.failedProxies.get(proxyKey) || 0;

    this.failedProxies.set(proxyKey, failures + 1);
    console.log(
      `Proxy ${proxyKey} failed (${failures + 1}/${this.maxFailures}): ${
        error.message
      }`
    );

    // If max failures reached, ban the proxy
    if (failures + 1 >= this.maxFailures) {
      this.banProxy(proxy);
    }
  }

  /**
   * Ban a proxy for a certain duration
   * @param {Object} proxy - The proxy to ban
   */
  banProxy(proxy) {
    const proxyKey = `${proxy.host}:${proxy.port}`;
    this.failedProxies.set(proxyKey, {
      failures: this.maxFailures,
      bannedUntil: Date.now() + this.banDuration,
    });
    console.log(
      `Proxy ${proxyKey} banned for ${this.banDuration / 60000} minutes`
    );
  }

  /**
   * Check if a proxy is currently banned
   * @param {Object} proxy - The proxy to check
   * @returns {boolean} True if the proxy is banned
   */
  isProxyBanned(proxy) {
    const proxyKey = `${proxy.host}:${proxy.port}`;
    const failureData = this.failedProxies.get(proxyKey);

    if (!failureData) return false;

    // If it's just a number, it's the failure count
    if (typeof failureData === "number") return false;

    // If it's an object with bannedUntil, check if the ban has expired
    if (failureData.bannedUntil && Date.now() < failureData.bannedUntil) {
      return true;
    }

    // Ban has expired, reset the failure count
    this.failedProxies.set(proxyKey, 0);
    return false;
  }

  /**
   * Get the proxy configuration for use with axios or other HTTP clients
   * @param {Object} proxy - The proxy object
   * @returns {Object} Proxy configuration object
   */
  getProxyConfig(proxy) {
    if (!proxy) return null;

    const auth =
      proxy.username && proxy.password
        ? `${proxy.username}:${proxy.password}`
        : null;

    return {
      host: proxy.host,
      port: proxy.port,
      auth: auth
        ? { username: proxy.username, password: proxy.password }
        : undefined,
      protocol: proxy.protocol || "http",
    };
  }

  /**
   * Get the current proxy statistics
   * @returns {Object} Statistics about proxy usage
   */
  getStats() {
    const bannedCount = Array.from(this.failedProxies.values()).filter(
      (data) =>
        typeof data === "object" &&
        data.bannedUntil &&
        Date.now() < data.bannedUntil
    ).length;

    return {
      totalProxies: this.proxies.length,
      currentIndex: this.currentIndex,
      bannedProxies: bannedCount,
      availableProxies: this.proxies.length - bannedCount,
    };
  }
}

// Export a singleton instance
module.exports = new ProxyManager();
