const fs = require("fs");
const path = require("path");
const axios = require("axios");
const { getNextProxy, getCurrentProxy } = require("../config/proxy.config");

class ScraperControl {
  constructor() {
    this.proxy = getCurrentProxy();
    this.requestCount = 0;
    this.maxRequestsPerProxy = 100; // Adjust based on your needs
    this.retryDelay = 5000; // 5 seconds
    this.maxRetries = 3;
  }

  async makeRequest(url, options = {}) {
    let retries = 0;

    while (retries < this.maxRetries) {
      try {
        if (this.requestCount >= this.maxRequestsPerProxy) {
          this.rotateProxy();
        }

        const response = await axios({
          url,
          proxy: this.proxy,
          ...options,
        });

        this.requestCount++;
        return response.data;
      } catch (error) {
        console.error(
          `Request failed (attempt ${retries + 1}/${this.maxRetries}):`,
          error.message
        );
        retries++;

        if (retries < this.maxRetries) {
          this.rotateProxy();
          await new Promise((resolve) => setTimeout(resolve, this.retryDelay));
        } else {
          throw error;
        }
      }
    }
  }

  rotateProxy() {
    this.proxy = getNextProxy();
    this.requestCount = 0;
    console.log("Rotated to new proxy:", this.proxy.host);
  }

  async indexFiles(directory) {
    try {
      const files = fs.readdirSync(directory);
      const jsonFiles = files.filter((file) => file.endsWith(".json"));

      const index = jsonFiles.map((file) => {
        const stats = fs.statSync(path.join(directory, file));
        return {
          filename: file,
          size: stats.size,
          lastModified: stats.mtime,
          path: path.join(directory, file),
        };
      });

      // Save index to file
      const indexPath = path.join(directory, "file_index.json");
      fs.writeFileSync(indexPath, JSON.stringify(index, null, 2));

      console.log(`Indexed ${jsonFiles.length} files`);
      return index;
    } catch (error) {
      console.error("Error indexing files:", error);
      throw error;
    }
  }

  async processFile(filePath) {
    try {
      const data = fs.readFileSync(filePath, "utf8");
      return JSON.parse(data);
    } catch (error) {
      console.error(`Error processing file ${filePath}:`, error);
      throw error;
    }
  }
}

module.exports = ScraperControl;
