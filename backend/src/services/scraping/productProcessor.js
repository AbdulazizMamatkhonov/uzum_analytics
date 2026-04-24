const Logger = require("../../utils/logger");
const fileUtils = require("../../utils/fileUtils");

class ProductProcessor {
  constructor() {
    this.processedIds = new Set();
    this.failedProducts = new Set();
  }

  isActiveProduct(product) {
    if (!product || !product.id) {
      return false;
    }

    if (!product.title || product.title === "Unknown Product") {
      return false;
    }

    if (!product.minSellPrice || product.minSellPrice === 0) {
      return false;
    }

    if (product.shortDescription && product.shortDescription !== "") {
      return true;
    }

    if (product.ordersQuantity > 0) {
      return true;
    }

    return false;
  }

  async processProduct(productId, apiService) {
    Logger.info(`Processing product ${productId}...`);

    try {
      const product = await apiService.fetchProductDetails(productId);

      if (!product) {
        Logger.warning(`Product ${productId} not found or is null`);
        return null;
      }

      Logger.success(`Product ${productId} fetched successfully`);

      if (this.isActiveProduct(product)) {
        Logger.info(`Product ${productId} is active, saving...`);
        fileUtils.appendProductToFile(product);
        return { status: "active", product };
      } else {
        Logger.info(`Product ${productId} is not active, skipping`);
        return { status: "inactive", product };
      }
    } catch (error) {
      Logger.error(`Error processing product ${productId}: ${error.message}`);
      return { status: "error", error: error.message };
    }
  }

  async processBatch(productIds, apiService, concurrencyLimit) {
    const pLimit = require("p-limit");
    const limit = pLimit(concurrencyLimit);
    const batchPromises = productIds.map((productId) =>
      limit(() => this.processProduct(productId, apiService))
    );

    return Promise.all(batchPromises);
  }

  saveProgress() {
    fileUtils.saveProgress({
      lastProcessedId: Math.max(...Array.from(this.processedIds), 0),
      totalProcessed: this.processedIds.size,
      totalFailed: this.failedProducts.size,
      timestamp: new Date().toISOString(),
    });
  }
}

module.exports = new ProductProcessor();
