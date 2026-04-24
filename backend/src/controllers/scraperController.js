const browserService = require("../services/browser");
const scraperService = require("../services/scraper");
const fileUtils = require("../utils/fileUtils");
const apiService = require("../services/api");
const path = require("path");
const fs = require("fs");
const config = require("../config/config");
const { runCategoryItemsFetch } = require("../services/categoryFetchRunner");
const savePath = path.join(__dirname, "..", "..", "data");

const scraperController = {
  async scrapeCategory(req, res) {
    try {
      const { categoryId } = req.body;

      if (!categoryId) {
        return res.status(400).json({ message: "Category ID is required" });
      }

      console.log(`Starting scraping for category ID: ${categoryId}`);

      // Initialize browser and get token
      await browserService.initBrowser();
      await browserService.extractFreshToken();

      // Start scraping for the specific category
      await scraperService.scrapeProducts(categoryId);

      // Cleanup
      await browserService.cleanup();

      // Ensure all data is saved
      await fileUtils.flushRemainingData();

      res.json({
        message: "Scraping completed successfully",
        categoryId,
      });
    } catch (error) {
      console.error("Error during scraping:", error);
      res.status(500).json({
        message: "Error during scraping",
        error: error.message,
      });
    }
  },

  async getCategoryItems(req, res) {
    try {
      const { categoryId } = req.body;

      if (!categoryId) {
        return res.status(400).json({ message: "Category ID is required" });
      }

      console.log(`Starting category items fetch for: ${categoryId}`);

      const searchType = /^[0-9]+$/.test(String(categoryId))
        ? "category"
        : "text";
      console.log(`Using search type: ${searchType} for input: ${categoryId}`);

      const productIds = await apiService.getAllCategoryProductIds(
        categoryId,
        searchType
      );

      console.log(`\n📦 Found ${productIds.length} products to fetch`);

      const result = await runCategoryItemsFetch({
        categoryId,
        searchType,
        productIds,
        tenantId: req.tenant?._id,
        jobId: null,
      });

      console.log(`\n💾 Final data saved to ${result.filePath}`);

      res.json(result);
    } catch (error) {
      console.error("Error getting category items:", error);
      res.status(500).json({ error: error.message });
    }
  },

  async uploadJsonFile(req, res, next) {
    try {
      if (!req.file) {
        throw new Error("No file uploaded");
      }

      const filePath = req.file.path;
      console.log(`\n📥 File uploaded successfully: ${filePath}`);

      // Read and validate the JSON file
      const fileContent = fs.readFileSync(filePath, "utf8");
      let jsonData;
      try {
        jsonData = JSON.parse(fileContent);
      } catch (error) {
        throw new Error(`Invalid JSON file: ${error.message}`);
      }

      // Add metadata to the file
      const metadata = {
        originalName: req.file.originalname,
        uploadTime: new Date().toISOString(),
        size: req.file.size,
        mimetype: req.file.mimetype,
        processingStatus: "completed",
      };

      // Save the file with metadata
      const processedFilePath = path.join(
        path.dirname(filePath),
        `processed_${path.basename(filePath)}`
      );

      fs.writeFileSync(
        processedFilePath,
        JSON.stringify({ ...jsonData, _metadata: metadata }, null, 2)
      );

      // Remove the original uploaded file
      fs.unlinkSync(filePath);

      console.log(`\n💾 Processed file saved: ${processedFilePath}`);

      // Don't send response, let the next middleware handle it
      next();
    } catch (error) {
      next(error);
    }
  },
};

module.exports = scraperController;
