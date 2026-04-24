const config = require("../config/config");
const apiService = require("./api");
const fileUtils = require("../utils/fileUtils");
const pLimit = require("p-limit").default;

class ScraperService {
  constructor() {
    this.activeProducts = new Map();
    this.processedIds = new Set();
    this.failedProducts = new Set();
    this.processingBatches = 0;
    this.lastProgressSave = Date.now();
    this.progressSaveInterval = 60000; // Save progress every minute
    this.apiService = apiService;
    this.isRunning = false;
    this.lastProcessedId = null;
    this.totalProcessed = 0;
    this.totalActive = 0;
    this.batchSize = config.BATCH_SIZE;
    this.delayBetweenRequests = config.DELAY_BETWEEN_REQUESTS;
    this.maxRetries = config.MAX_RETRIES;
    this.maxConcurrent = config.PARALLEL_REQUESTS;
    this.limit = pLimit(this.maxConcurrent);

    // Metrics tracking
    this.metrics = {
      startTime: null,
      lastMetricsTime: null,
      metricsInterval: 10000, // Display metrics every 10 seconds
      productsPerSecond: 0,
      activeProductsRatio: 0,
      batchProcessingTime: 0,
      totalBatches: 0,
      averageBatchTime: 0,
      lastBatchStartTime: null,
      lastBatchEndTime: null,
      totalErrors: 0,
      errorRate: 0,
      lastProcessedCount: 0,
    };
  }

  async scrapeProducts() {
    if (this.isRunning) {
      console.log("Scraper is already running");
      return;
    }

    this.isRunning = true;
    this.metrics.startTime = Date.now();
    this.metrics.lastMetricsTime = Date.now();
    console.log("Starting product scraping...");

    // Set up metrics display interval
    const metricsInterval = setInterval(() => {
      if (!this.isRunning) {
        clearInterval(metricsInterval);
        return;
      }
      this.displayMetrics();
    }, this.metrics.metricsInterval);

    try {
      // Load progress from file
      this.lastProcessedId = fileUtils.loadProgress();
      console.log(`Resuming from ID: ${this.lastProcessedId}`);

      // Process products in batches
      while (this.isRunning) {
        this.metrics.lastBatchStartTime = Date.now();
        await this.processBatch();
        this.metrics.lastBatchEndTime = Date.now();
        this.metrics.batchProcessingTime =
          this.metrics.lastBatchEndTime - this.metrics.lastBatchStartTime;
        this.metrics.totalBatches++;
        this.metrics.averageBatchTime =
          (this.metrics.averageBatchTime * (this.metrics.totalBatches - 1) +
            this.metrics.batchProcessingTime) /
          this.metrics.totalBatches;

        // Check if we should save progress
        const now = Date.now();
        if (now - this.lastProgressSave > this.progressSaveInterval) {
          await fileUtils.saveProgress(this.lastProcessedId);
          this.lastProgressSave = now;
          console.log(
            `Progress saved: Processed ${this.totalProcessed} products, ${this.totalActive} active`
          );
        }
      }

      // Final progress save
      await fileUtils.saveProgress(this.lastProcessedId);
      console.log(
        `Scraping completed. Processed ${this.totalProcessed} products, ${this.totalActive} active`
      );

      // Flush any remaining data in the buffer
      await fileUtils.flushRemainingData();
    } catch (error) {
      console.error("Error during scraping:", error);
      // Save progress even if there's an error
      await fileUtils.saveProgress(this.lastProcessedId);
      // Flush any remaining data
      await fileUtils.flushRemainingData();
    } finally {
      this.isRunning = false;
      clearInterval(metricsInterval);
      // Display final metrics
      this.displayMetrics(true);
    }
  }

  displayMetrics(isFinal = false) {
    const now = Date.now();
    const elapsedSinceLastMetrics = (now - this.metrics.lastMetricsTime) / 1000;
    const elapsedSinceStart = (now - this.metrics.startTime) / 1000;

    // Calculate products processed since last metrics
    const productsSinceLastMetrics =
      this.totalProcessed - this.metrics.lastProcessedCount;
    this.metrics.productsPerSecond =
      productsSinceLastMetrics / elapsedSinceLastMetrics;

    // Calculate active products ratio
    this.metrics.activeProductsRatio =
      this.totalProcessed > 0
        ? (this.totalActive / this.totalProcessed) * 100
        : 0;

    // Calculate error rate
    this.metrics.errorRate =
      this.totalProcessed > 0
        ? (this.metrics.totalErrors / this.totalProcessed) * 100
        : 0;

    // Update last metrics time and count
    this.metrics.lastMetricsTime = now;
    this.metrics.lastProcessedCount = this.totalProcessed;

    // Display metrics
    console.log("\n=== SCRAPING METRICS ===");
    console.log(`Total products processed: ${this.totalProcessed}`);
    console.log(
      `Active products: ${
        this.totalActive
      } (${this.metrics.activeProductsRatio.toFixed(2)}%)`
    );
    console.log(
      `Current speed: ${this.metrics.productsPerSecond.toFixed(
        2
      )} products/second`
    );
    console.log(
      `Average batch processing time: ${this.metrics.averageBatchTime.toFixed(
        2
      )}ms`
    );
    console.log(`Total batches processed: ${this.metrics.totalBatches}`);
    console.log(`Error rate: ${this.metrics.errorRate.toFixed(2)}%`);
    console.log(`Running time: ${elapsedSinceStart.toFixed(2)} seconds`);
    if (isFinal) {
      console.log(
        `Final average speed: ${(
          this.totalProcessed / elapsedSinceStart
        ).toFixed(2)} products/second`
      );
    }
    console.log("=======================\n");
  }

  async processBatch() {
    const batch = [];
    const batchPromises = [];

    // Create a batch of product IDs to process
    for (let i = 0; i < this.batchSize; i++) {
      const productId = this.lastProcessedId + i + 1;
      batch.push(productId);
    }

    // Process each product in the batch with concurrency control
    for (const productId of batch) {
      // Use p-limit to control concurrency
      batchPromises.push(this.limit(() => this.processProduct(productId)));
    }

    // Wait for all products in the batch to be processed
    await Promise.all(batchPromises);

    // Update the last processed ID
    this.lastProcessedId = batch[batch.length - 1];
  }

  async processProduct(productId) {
    console.log(`Fetching product ${productId}...`);

    try {
      const product = await this.apiService.fetchProductDetails(productId);

      if (!product) {
        console.log(`Product ${productId} not found or is null`);
        return;
      }

      console.log(`Product ${productId} fetched successfully`);

      // Check if the product is active
      if (fileUtils.isActiveProduct(product)) {
        console.log(`Product ${productId} is active, saving...`);
        this.totalActive++;

        // Save the product to file - NON-BLOCKING
        fileUtils.appendProductToFile(product);
      } else {
        console.log(`Product ${productId} is not active, skipping`);
      }

      this.totalProcessed++;

      // Add delay after processing the product (moved from processBatch)
      if (this.delayBetweenRequests > 0) {
        await new Promise((resolve) =>
          setTimeout(resolve, this.delayBetweenRequests)
        );
      }
    } catch (error) {
      console.error(`Error processing product ${productId}:`, error.message);
      this.metrics.totalErrors++;
    }
  }

  stop() {
    console.log("Stopping scraper...");
    this.isRunning = false;
  }

  saveProgressIfNeeded() {
    const now = Date.now();
    if (now - this.lastProgressSave > this.progressSaveInterval) {
      this.saveProgress();
      this.lastProgressSave = now;
    }
  }

  saveProgress() {
    fileUtils.saveProgress({
      lastProcessedId: Math.max(...Array.from(this.processedIds), 0),
      totalProcessed: this.processedIds.size,
      totalActive: this.activeProducts.size,
      totalFailed: this.failedProducts.size,
      timestamp: new Date().toISOString(),
    });
  }

  isActiveProduct(product) {
    // Check if product exists and has required fields
    if (!product || !product.id) {
      return false;
    }

    // Check if product has a valid title
    if (!product.title || product.title === "Unknown Product") {
      return false;
    }

    // Check if product has a valid price
    if (!product.minSellPrice || product.minSellPrice === 0) {
      return false;
    }

    // If we have a description, that's a good sign
    if (product.shortDescription && product.shortDescription !== "") {
      return true;
    }

    // If we have orders, that's also a good sign
    if (product.ordersQuantity > 0) {
      return true;
    }

    // Default to false if we can't determine
    return false;
  }

  async processBatchesInParallel(batchIds) {
    this.processingBatches++;
    try {
      const results = await this.processBatch(batchIds);

      const activeCount = results.filter((r) => r.status === "active").length;
      const failedCount = results.filter(
        (r) => r.status === "failed" || r.status === "error"
      ).length;

      console.log(`Batch results:
        - Active products: ${activeCount}
        - Inactive products: ${results.length - activeCount - failedCount}
        - Failed requests: ${failedCount}
        - Total active products so far: ${this.activeProducts.size}
      `);

      return results;
    } finally {
      this.processingBatches--;
    }
  }
}

module.exports = new ScraperService();
