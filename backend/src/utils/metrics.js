class Metrics {
  constructor() {
    this.metrics = {
      startTime: null,
      lastMetricsTime: null,
      metricsInterval: 10000,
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
      totalProcessed: 0,
      totalActive: 0,
    };
  }

  start() {
    this.metrics.startTime = Date.now();
    this.metrics.lastMetricsTime = Date.now();
  }

  updateBatchMetrics(startTime, endTime) {
    this.metrics.batchProcessingTime = endTime - startTime;
    this.metrics.totalBatches++;
    this.metrics.averageBatchTime =
      (this.metrics.averageBatchTime * (this.metrics.totalBatches - 1) +
        this.metrics.batchProcessingTime) /
      this.metrics.totalBatches;
  }

  updateProductMetrics(processed, active) {
    this.metrics.totalProcessed = processed;
    this.metrics.totalActive = active;
    this.metrics.activeProductsRatio =
      processed > 0 ? (active / processed) * 100 : 0;
  }

  updateErrorMetrics() {
    this.metrics.totalErrors++;
    this.metrics.errorRate =
      this.metrics.totalProcessed > 0
        ? (this.metrics.totalErrors / this.metrics.totalProcessed) * 100
        : 0;
  }

  getCurrentMetrics() {
    const now = Date.now();
    const elapsedSinceLastMetrics = (now - this.metrics.lastMetricsTime) / 1000;
    const elapsedSinceStart = (now - this.metrics.startTime) / 1000;

    const productsSinceLastMetrics =
      this.metrics.totalProcessed - this.metrics.lastProcessedCount;
    this.metrics.productsPerSecond =
      productsSinceLastMetrics / elapsedSinceLastMetrics;

    this.metrics.lastMetricsTime = now;
    this.metrics.lastProcessedCount = this.metrics.totalProcessed;

    return {
      totalProcessed: this.metrics.totalProcessed,
      activeProducts: `${
        this.metrics.totalActive
      } (${this.metrics.activeProductsRatio.toFixed(2)}%)`,
      currentSpeed: `${this.metrics.productsPerSecond.toFixed(
        2
      )} products/second`,
      averageBatchTime: `${this.metrics.averageBatchTime.toFixed(2)}ms`,
      totalBatches: this.metrics.totalBatches,
      errorRate: `${this.metrics.errorRate.toFixed(2)}%`,
      runningTime: `${elapsedSinceStart.toFixed(2)} seconds`,
    };
  }

  getFinalMetrics() {
    const now = Date.now();
    const elapsedSinceStart = (now - this.metrics.startTime) / 1000;
    const metrics = this.getCurrentMetrics();
    metrics.finalAverageSpeed = `${(
      this.metrics.totalProcessed / elapsedSinceStart
    ).toFixed(2)} products/second`;
    return metrics;
  }
}

module.exports = Metrics;
