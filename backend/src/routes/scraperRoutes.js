const express = require("express");
const router = express.Router();
const scraperController = require("../controllers/scraperController");
const exportService = require("../services/exportService");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

// Configure multer for file upload
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = path.join(__dirname, "..", "..", "uploads");
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    cb(null, `upload_${timestamp}.json`);
  },
});

const upload = multer({
  storage: storage,
  fileFilter: function (req, file, cb) {
    // Only accept JSON files
    if (file.mimetype !== "application/json") {
      return cb(new Error("Only JSON files are allowed"), false);
    }
    cb(null, true);
  },
  limits: {
    fileSize: 200 * 1024 * 1024, // Limit file size to 200MB
  },
});

router.post("/scrape", scraperController.scrapeCategory);
router.post("/items", scraperController.getCategoryItems);

// Modified upload route to handle Excel conversion
router.post("/upload", upload.single("file"), async (req, res) => {
  let filePath;
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    filePath = req.file.path;
    console.log(`\n📥 File uploaded successfully: ${filePath}`);

    // Read and validate the JSON file
    const fileContent = fs.readFileSync(filePath, "utf8");
    console.log("\n📄 File content:", fileContent.substring(0, 200) + "..."); // Log first 200 chars

    let jsonData;
    try {
      jsonData = JSON.parse(fileContent);
      console.log("\n✅ JSON parsed successfully");
      console.log("📊 Data structure:", {
        isArray: Array.isArray(jsonData),
        hasProducts: !!jsonData.products,
        keys: Object.keys(jsonData),
      });
    } catch (error) {
      console.error("\n❌ JSON parse error:", error);
      fs.unlinkSync(filePath);
      return res.status(400).json({
        message: "Invalid JSON file",
        error: error.message,
      });
    }

    // Clean up the uploaded file immediately after reading
    fs.unlinkSync(filePath);
    console.log(`\n🗑️ Cleaned up uploaded file: ${filePath}`);

    // Process the data and convert to Excel
    console.log("\n🔄 Starting Excel conversion...");
    const result = await exportService.processAndExport(jsonData);
    console.log(`\n✅ Excel conversion complete. Rows: ${result.rowCount}`);

    // Set headers for Excel file download
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader("Content-Disposition", "attachment; filename=products.xlsx");
    res.setHeader("Content-Length", result.buffer.length);

    // Send the Excel file
    res.send(result.buffer);
  } catch (error) {
    console.error("\n❌ Error processing file:", error);
    // Clean up on error if file exists
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    res.status(500).json({
      message: "Error processing file",
      error: error.message,
    });
  }
});

module.exports = router;
