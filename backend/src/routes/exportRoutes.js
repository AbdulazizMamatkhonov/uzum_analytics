const express = require("express");
const ExcelJS = require("exceljs");
const Product = require("../models/product.model"); // Adjust path if needed

const router = express.Router();

router.get("/export-products/:category", async (req, res) => {
  try {
    const { category } = req.params;

    const products = await Product.find({ category })
      .sort({ weeklySales: -1 })
      .lean();

    // Get all unique SKU property keys
    const allSkuPropKeys = new Set();
    products.forEach((product) => {
      product.skus?.forEach((sku) => {
        if (sku.properties && typeof sku.properties === "object") {
          Object.keys(sku.properties).forEach((key) => allSkuPropKeys.add(key));
        }
      });
    });

    const skuPropKeysArray = Array.from(allSkuPropKeys);

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Products");

    // Headers: Main product + SKU props
    worksheet.columns = [
      { header: "ProductID", key: "productId", width: 12 },
      { header: "Title", key: "title", width: 30 },
      { header: "Category", key: "category", width: 15 },
      { header: "WeeklySales", key: "weeklySales", width: 15 },
      { header: "SKU_ID", key: "skuId", width: 12 },
      { header: "SellPrice", key: "sellPrice", width: 15 },
      ...skuPropKeysArray.map((key) => ({ header: key, key: key, width: 15 })),
      { header: "ShopName", key: "shopName", width: 20 },
    ];

    products.forEach((product) => {
      // Main product row (no SKU details)
      worksheet.addRow({
        productId: product.id,
        title: product.title,
        category: product.category,
        weeklySales: product.weeklySales,
        skuId: "",
        sellPrice: "",
        shopName: product.shop?.title || "-",
      });

      // SKU rows (no weekly sales)
      product.skus?.forEach((sku) => {
        const row = {
          productId: "",
          title: "",
          category: "",
          weeklySales: "",
          skuId: sku.id,
          sellPrice: sku.sellPrice?.toLocaleString("uz-UZ") || "-",
          shopName: "", // Already shown above
        };

        skuPropKeysArray.forEach((key) => {
          row[key] = sku.properties?.[key] || "-";
        });

        worksheet.addRow(row);
      });
    });

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=${category}-products.xlsx`
    );

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error("Export failed:", err);
    res.status(500).send("Failed to export products.");
  }
});

module.exports = router;
