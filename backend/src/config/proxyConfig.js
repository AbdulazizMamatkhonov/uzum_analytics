/**
 * Proxy Configuration
 *
 * This module contains configuration settings for proxy management.
 * These settings will be used once good proxies are available.
 */

module.exports = {
  // Proxy rotation settings
  rotation: {
    maxConsecutiveFailures: 3, // Number of consecutive failures before marking a proxy as failed
    banDuration: 3600000, // Duration to ban a proxy after max failures (1 hour in milliseconds)
    retryDelay: 5000, // Delay between retries when a proxy fails (5 seconds)
    maxRetries: 3, // Maximum number of retries for a single request
  },

  // Cookie settings
  cookies: {
    expiryTime: 3600000, // Default cookie expiry time (1 hour in milliseconds)
    refreshThreshold: 300000, // Time before expiry to refresh cookies (5 minutes)
    maxAge: 86400000, // Maximum age of cookies before forcing refresh (24 hours)
  },

  // Proxy validation settings
  validation: {
    timeout: 10000, // Timeout for proxy validation requests (10 seconds)
    testUrl: "https://api.ozon.ru", // URL to test proxy connectivity
    successCodes: [200, 201, 202, 203, 204], // HTTP status codes considered successful
    maxLatency: 5000, // Maximum acceptable latency in milliseconds
  },

  // Rate limiting settings
  rateLimit: {
    requestsPerMinute: 60, // Maximum requests per minute per proxy
    burstSize: 10, // Maximum number of requests in a burst
    cooldownPeriod: 15000, // Cooldown period after burst (15 seconds)
  },

  // Proxy pool settings
  pool: {
    minSize: 5, // Minimum number of proxies to maintain
    maxSize: 20, // Maximum number of proxies in the pool
    cleanupInterval: 300000, // Interval to clean up failed/banned proxies (5 minutes)
    healthCheckInterval: 600000, // Interval to check proxy health (10 minutes)
  },

  // Logging settings
  logging: {
    enabled: true,
    level: "info", // Log level for proxy-related messages
    file: "proxy.log", // Log file for proxy-related messages
  },
};
