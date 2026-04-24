const config = require("../../config/config");
const apiService = require("../api/apiService");
const productProcessor = require("./productProcessor");
const Metrics = require("../../utils/metrics");
const Logger = require("../../utils/logger");
const fileUtils = require("../../utils/fileUtils");

class ScraperService {
  constructor() {
    this.isRunning = false;
    this.lastProcessedId = null;
    this.metrics = new Metrics();
    this.batchSize = config.BATCH_SIZE;
    this.delayBetweenRequests = config.DELAY_BETWEEN_REQUESTS;
    this.maxConcurrent = config.PARALLEL_REQUESTS;
  }

  async scrapeProducts() {
    if (this.isRunning) {
      Logger.warning("Scraper is already running");
      return;
    }

    this.isRunning = true;
    this.metrics.start();
    Logger.info("Starting product scraping...");

    try {
      this.lastProcessedId = fileUtils.loadProgress();
      Logger.info(`Resuming from ID: ${this.lastProcessedId}`);

      while (this.isRunning) {
        const batchStartTime = Date.now();
        await this.processBatch();
        const batchEndTime = Date.now();

        this.metrics.updateBatchMetrics(batchStartTime, batchEndTime);
        this.saveProgressIfNeeded();
      }

      this.saveFinalProgress();
    } catch (error) {
      Logger.error(`Error during scraping: ${error.message}`);
      this.saveProgressIfNeeded();
    } finally {
      this.isRunning = false;
      this.displayFinalMetrics();
    }
  }

  async processBatch() {
    const batch = [];
    for (let i = 0; i < this.batchSize; i++) {
      const productId = this.lastProcessedId + i + 1;
      batch.push(productId);
    }

    const results = await productProcessor.processBatch(
      batch,
      apiService,
      this.maxConcurrent
    );

    const activeCount = results.filter((r) => r?.status === "active").length;
    const errorCount = results.filter((r) => r?.status === "error").length;

    this.metrics.updateProductMetrics(
      this.metrics.metrics.totalProcessed + batch.length,
      this.metrics.metrics.totalActive + activeCount
    );

    if (errorCount > 0) {
      this.metrics.updateErrorMetrics();
    }

    this.lastProcessedId = batch[batch.length - 1];
  }

  saveProgressIfNeeded() {
    const now = Date.now();
    if (now - this.lastProgressSave > config.PROGRESS_SAVE_INTERVAL) {
      productProcessor.saveProgress();
      this.lastProgressSave = now;
      Logger.info(
        `Progress saved: Processed ${this.metrics.metrics.totalProcessed} products, ` +
          `${this.metrics.metrics.totalActive} active`
      );
    }
  }

  saveFinalProgress() {
    productProcessor.saveProgress();
    Logger.success(
      `Scraping completed. Processed ${this.metrics.metrics.totalProcessed} products, ` +
        `${this.metrics.metrics.totalActive} active`
    );
    fileUtils.flushRemainingData();
  }

  displayFinalMetrics() {
    const finalMetrics = this.metrics.getFinalMetrics();
    Logger.metrics(finalMetrics);
  }

  stop() {
    Logger.info("Stopping scraper...");
    this.isRunning = false;
  }
}

module.exports = new ScraperService();
