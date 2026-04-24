const exportService = require("../services/exportService");

const exportController = {
  async exportCategoryData(req, res) {
    try {
      const { categoryId, format = "json" } = req.body;

      if (!categoryId) {
        return res.status(400).json({
          success: false,
          message: "Category ID is required",
        });
      }

      const result = await exportService.exportCategoryData(categoryId, format);
      res.json(result);
    } catch (error) {
      console.error("Error in exportCategoryData:", error);
      res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  },

  async listCategories(req, res) {
    try {
      const categories = await exportService.listAvailableCategories();
      res.json({
        success: true,
        categories,
      });
    } catch (error) {
      console.error("Error in listCategories:", error);
      res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  },

  async processJsonFile(req, res) {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: "No file uploaded",
        });
      }

      // Read and parse the uploaded JSON file
      const jsonData = JSON.parse(req.file.buffer.toString());

      // Process and export to Excel
      const result = await exportService.processAndExport(jsonData);

      // Set headers for Excel file download
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.setHeader(
        "Content-Disposition",
        "attachment; filename=products.xlsx"
      );
      res.setHeader("Content-Length", result.buffer.length);

      // Send the Excel file
      res.send(result.buffer);
    } catch (error) {
      console.error("Error processing JSON file:", error);
      res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  },
};

module.exports = exportController;
