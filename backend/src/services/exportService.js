const fs = require("fs").promises;
const path = require("path");
const { createObjectCsvWriter } = require("csv-writer");
const { promisify } = require("util");
const exec = promisify(require("child_process").exec);
const ExcelJS = require("exceljs");

class ExportService {
  constructor() {
    this.dataDir = path.join(process.cwd(), "data");
    this.exportDir = path.join(process.cwd(), "exports");
    this.ensureDirectories();
  }

  async ensureDirectories() {
    try {
      await fs.mkdir(this.exportDir, { recursive: true });
    } catch (error) {
      if (error.code !== "EEXIST") {
        throw error;
      }
    }
  }

  async readCategoryFile(filePath) {
    try {
      const data = await fs.readFile(filePath, "utf8");
      return JSON.parse(data);
    } catch (error) {
      console.error(`Error reading file ${filePath}:`, error);
      throw error;
    }
  }

  async processCategoryData(data) {
    // Remove duplicates and sort
    const uniqueIds = [...new Set(data.productIds)].sort((a, b) => a - b);

    return {
      categoryId: data.categoryId,
      timestamp: data.timestamp,
      totalProducts: uniqueIds.length,
      productIds: uniqueIds,
    };
  }

  async exportToCSV(data, outputPath) {
    const csvWriter = createObjectCsvWriter({
      path: outputPath,
      header: [{ id: "productId", title: "Product ID" }],
    });

    const records = data.productIds.map((id) => ({ productId: id }));
    await csvWriter.writeRecords(records);
  }

  async exportToJSON(data, outputPath) {
    await fs.writeFile(outputPath, JSON.stringify(data, null, 2));
  }

  async exportToTXT(data, outputPath) {
    const content = data.productIds.join("\n");
    await fs.writeFile(outputPath, content);
  }

  async exportToExcelBuffer(data) {
    try {
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet("Products");

      // Add headers
      worksheet.columns = [
        { header: "ID", key: "id", width: 10 },
        { header: "Name", key: "name", width: 30 },
        { header: "Price", key: "price", width: 15 },
        { header: "Description", key: "description", width: 50 },
        { header: "Category", key: "category", width: 20 },
      ];

      // Style the header row
      worksheet.getRow(1).font = { bold: true };
      worksheet.getRow(1).alignment = {
        vertical: "middle",
        horizontal: "center",
      };

      // Add data
      worksheet.addRows(data);

      // Return the buffer
      return await workbook.xlsx.writeBuffer();
    } catch (error) {
      console.error("Error creating Excel file:", error);
      throw error;
    }
  }

  async processJsonData(jsonData) {
    try {
      // Validate the JSON structure
      if (!jsonData || !Array.isArray(jsonData)) {
        throw new Error(
          "Invalid JSON data format. Expected an array of products."
        );
      }

      // Process the data
      const processedData = jsonData.map((product) => ({
        id: product.id || "",
        name: product.name || "",
        price: product.price || "",
        description: product.description || "",
        category: product.category || "",
        // Add more fields as needed
      }));

      return processedData;
    } catch (error) {
      console.error("Error processing JSON data:", error);
      throw error;
    }
  }

  async processAndExport(data) {
    try {
      console.log("\n🔍 Processing data for Excel export...");
      console.log("📦 Input data type:", typeof data);
      console.log("📦 Is array:", Array.isArray(data));
      if (typeof data === "object") {
        console.log("📦 Object keys:", Object.keys(data));
      }

      // Extract products array from the data
      let products;
      if (Array.isArray(data)) {
        console.log("📦 Using array directly");
        products = data;
      } else if (data.products && Array.isArray(data.products)) {
        console.log("📦 Using products array from object");
        products = data.products;
      } else if (data.productIds && Array.isArray(data.productIds)) {
        console.log("📦 Using productIds array from object");
        products = data.productIds.map((id) => ({ id }));
      } else {
        console.error("❌ Invalid data structure:", data);
        throw new Error(
          "Invalid data format. Expected an array of products or an object with a products/productIds array."
        );
      }

      console.log(`📊 Processing ${products.length} products`);

      // Create a new workbook
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet("Products");

      // Define columns based on the data structure
      worksheet.columns = [
        { header: "ID", key: "id", width: 15 },
        { header: "Name", key: "name", width: 40 },
        { header: "Price", key: "price", width: 15 },
        { header: "Category", key: "category", width: 20 },
        { header: "Brand", key: "brand", width: 20 },
        { header: "Rating", key: "rating", width: 10 },
        { header: "Reviews", key: "reviews", width: 10 },
        { header: "Stock", key: "stock", width: 10 },
        { header: "URL", key: "url", width: 50 },
      ];

      // Style the header row
      worksheet.getRow(1).font = { bold: true };
      worksheet.getRow(1).alignment = {
        vertical: "middle",
        horizontal: "center",
      };
      worksheet.getRow(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFE0E0E0" },
      };

      // Add data rows
      products.forEach((product) => {
        worksheet.addRow({
          id: product.id || "",
          name: product.name || "",
          price: product.price || "",
          category: product.category || "",
          brand: product.brand || "",
          rating: product.rating || "",
          reviews: product.reviews || "",
          stock: product.stock || "",
          url: product.url || "",
        });
      });

      // Auto-filter for all columns
      worksheet.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: 1, column: worksheet.columns.length },
      };

      // Generate buffer
      const buffer = await workbook.xlsx.writeBuffer();

      return {
        buffer,
        rowCount: products.length,
      };
    } catch (error) {
      console.error("Error in processAndExport:", error);
      throw error;
    }
  }

  async exportCategoryData(categoryId, format = "json") {
    try {
      // Find the most recent file for this category
      const files = await fs.readdir(this.dataDir);
      const categoryFiles = files.filter(
        (file) =>
          file.startsWith(`category_${categoryId}_`) && file.endsWith(".json")
      );

      if (categoryFiles.length === 0) {
        throw new Error(`No data files found for category ${categoryId}`);
      }

      // Sort by timestamp and get the most recent
      const latestFile = categoryFiles.sort().pop();
      const filePath = path.join(this.dataDir, latestFile);

      // Read and process the data
      const rawData = await this.readCategoryFile(filePath);
      const processedData = await this.processCategoryData(rawData);

      // Create export filename
      const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
      const exportFilename = `category_${categoryId}_export_${timestamp}.${format}`;
      const exportPath = path.join(this.exportDir, exportFilename);

      // Export in the requested format
      switch (format.toLowerCase()) {
        case "csv":
          await this.exportToCSV(processedData, exportPath);
          break;
        case "json":
          await this.exportToJSON(processedData, exportPath);
          break;
        case "txt":
          await this.exportToTXT(processedData, exportPath);
          break;
        default:
          throw new Error(`Unsupported export format: ${format}`);
      }

      console.log(
        `Successfully exported category ${categoryId} data to ${exportPath}`
      );
      return {
        success: true,
        filePath: exportPath,
        format,
        totalProducts: processedData.totalProducts,
      };
    } catch (error) {
      console.error(`Error exporting category ${categoryId} data:`, error);
      throw error;
    }
  }

  async listAvailableCategories() {
    try {
      const files = await fs.readdir(this.dataDir);
      const categories = new Set();

      files.forEach((file) => {
        const match = file.match(/category_(\d+)_/);
        if (match) {
          categories.add(match[1]);
        }
      });

      return Array.from(categories);
    } catch (error) {
      console.error("Error listing available categories:", error);
      throw error;
    }
  }
}

module.exports = new ExportService();
