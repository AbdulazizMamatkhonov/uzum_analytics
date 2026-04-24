class Logger {
  static info(message) {
    console.log(`ℹ️ ${message}`);
  }

  static success(message) {
    console.log(`✅ ${message}`);
  }

  static error(message) {
    console.error(`❌ ${message}`);
  }

  static warning(message) {
    console.warn(`⚠️ ${message}`);
  }

  static debug(message) {
    if (process.env.NODE_ENV === "development") {
      console.debug(`🔍 ${message}`);
    }
  }

  static metrics(metrics) {
    console.log("\n=== SCRAPING METRICS ===");
    Object.entries(metrics).forEach(([key, value]) => {
      console.log(`${key}: ${value}`);
    });
    console.log("=======================\n");
  }
}

module.exports = Logger;
