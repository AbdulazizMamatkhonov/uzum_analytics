const axios = require("axios");
const config = require("../config/config");
const { HttpsProxyAgent } = require("https-proxy-agent");

class ProxyService {
  constructor() {
    this.proxies = [];
    this.currentProxyIndex = 0;
    this.workingProxies = [];
  }

  // Initialize with HTTP proxies
  async initializeProxies() {
    // Add your HTTP proxies here
    this.proxies = [
      "http://127.0.0.1:8000",
      "http://127.0.0.1:8001",
      "http://127.0.0.1:8002",
      // Add more HTTP proxies as needed
    ];
    console.log(`Initialized with ${this.proxies.length} HTTP proxies`);
  }

  // Test if a proxy is working
  async testProxy(proxyUrl) {
    try {
      console.log(`Testing proxy: ${proxyUrl}`);
      const startTime = Date.now();

      // Create HTTP agent
      const agent = new HttpsProxyAgent(proxyUrl);

      const response = await axios.get("https://api.ipify.org?format=json", {
        httpsAgent: agent,
        timeout: 10000,
      });

      const endTime = Date.now();
      const responseTime = endTime - startTime;

      if (response.status === 200) {
        console.log(
          `✅ Proxy ${proxyUrl} is working! Response time: ${responseTime}ms`
        );
        return {
          working: true,
          responseTime,
          ip: response.data.ip,
          agent: agent, // Store the agent for reuse
        };
      }
    } catch (error) {
      console.error(`❌ Proxy ${proxyUrl} failed:`, error.message);
    }
    return { working: false };
  }

  // Test all proxies and keep only working ones
  async testAllProxies() {
    this.workingProxies = [];
    for (const proxy of this.proxies) {
      const result = await this.testProxy(proxy);
      if (result.working) {
        this.workingProxies.push({
          url: proxy,
          responseTime: result.responseTime,
          ip: result.ip,
          agent: result.agent,
        });
      }
    }
    return this.workingProxies;
  }

  // Get next working proxy in rotation
  getNextProxy() {
    if (this.workingProxies.length === 0) {
      return null;
    }
    const proxy = this.workingProxies[this.currentProxyIndex];
    this.currentProxyIndex =
      (this.currentProxyIndex + 1) % this.workingProxies.length;
    return proxy;
  }

  // Get current proxy count
  getProxyCount() {
    return {
      total: this.proxies.length,
      working: this.workingProxies.length,
    };
  }

  /**
   * Stable proxy per worker id (Phase D sticky egress).
   */
  getStickyProxyForWorker(workerId) {
    if (this.workingProxies.length === 0) {
      return null;
    }
    const key = String(workerId ?? "default");
    let hash = 0;
    for (let i = 0; i < key.length; i++) {
      hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
    }
    const idx = hash % this.workingProxies.length;
    return this.workingProxies[idx];
  }
}

module.exports = new ProxyService();
