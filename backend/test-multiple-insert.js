const mongoose = require("mongoose");
const Product = require("./product.model");
const fs = require("fs");
const path = require("path");
const ScraperControl = require("./scraper/scraper.control");

// MongoDB connection URL
const MONGODB_URI = "mongodb://localhost:27017/Graphql-products";

// Function to extract number from text
const extractNumberFromText = (text) => {
  const match = text.match(/\d+/);
  return match ? parseInt(match[0], 10) : 0;
};

// Function to process a single product
const processProduct = (productData) => {
  // Provide default values for all required fields
  const processedProduct = {
    id: productData.id || Math.random().toString(36).substr(2, 9),
    title: productData.title || productData.name || "Unknown Product",
    name: productData.name || "Unknown Product",
    shortDescription:
      productData.shortDescription || "No description available",
    description: productData.description || "No detailed description available",
    price: productData.price || 0,
    minSellPrice: productData.minSellPrice || productData.price || 0,
    minFullPrice: productData.minFullPrice || productData.price || 0,
    category: productData.category || "Uncategorized",
    image: productData.image || "default-image.jpg",
    rating: productData.rating || 0,
    reviews: productData.reviews || [],
    stock: productData.stock || 0,
    soldThisWeek: 0, // Will be set from actions if available
    feedbackQuantity: productData.feedbackQuantity || 0,
    ordersQuantity: productData.ordersQuantity || 0,
    originality: productData.originality === true || false, // Ensure boolean value
    skuList: productData.skuList || [
      {
        id: Math.random().toString(36).substr(2, 9),
        name: "Default SKU",
        price: productData.price || 0,
        stock: productData.stock || 0,
        image: productData.image || "default-image.jpg",
      },
    ],
    shop: {
      id: productData.shop?.id || Math.random().toString(36).substr(2, 9),
      title: productData.shop?.title || "Unknown Shop",
      url: productData.shop?.url || "https://example.com",
      rating: productData.shop?.rating || 0,
      ordersQuantity: productData.shop?.ordersQuantity || 0,
      feedbackQuantity: productData.shop?.feedbackQuantity || 0,
      official: productData.shop?.official || false,
      seller: {
        accountId:
          productData.shop?.seller?.accountId ||
          Math.random().toString(36).substr(2, 9),
      },
    },
    createdAt: productData.createdAt || new Date(),
    updatedAt: productData.updatedAt || new Date(),
  };

  // Extract soldThisWeek from actions if available
  if (productData.actions && Array.isArray(productData.actions)) {
    const soldText = productData.actions.find(
      (action) =>
        action.text &&
        action.text.includes("Bu haftada") &&
        action.text.includes("kishi sotib oldi")
    );

    if (soldText) {
      processedProduct.soldThisWeek = extractNumberFromText(soldText.text);
      console.log("Found sold text:", soldText.text);
      console.log("Extracted number:", processedProduct.soldThisWeek);
    }
  }

  return processedProduct;
};

// Function to insert multiple products
const insertProducts = async (products) => {
  try {
    // Ensure products is an array
    if (!Array.isArray(products)) {
      console.error("Products is not an array:", typeof products);
      return;
    }

    const processedProducts = products.map(processProduct);

    // Insert products in batches to handle large datasets
    const batchSize = 100;
    for (let i = 0; i < processedProducts.length; i += batchSize) {
      const batch = processedProducts.slice(i, i + batchSize);

      // Create bulk operations for upsert
      const bulkOps = batch.map((product) => ({
        updateOne: {
          filter: { id: product.id },
          update: { $set: product },
          upsert: true,
        },
      }));

      const result = await Product.bulkWrite(bulkOps);
      console.log(
        `Successfully processed batch (${i + 1} to ${i + batch.length}):`
      );
      console.log(`- Upserted: ${result.upsertedCount}`);
      console.log(`- Modified: ${result.modifiedCount}`);
    }

    return processedProducts.length;
  } catch (error) {
    console.error("Error inserting products:", error);
    throw error;
  }
};

// Main function to run the test
const main = async () => {
  try {
    // Initialize scraper control
    const scraper = new ScraperControl();

    // Connect to MongoDB
    await mongoose.connect(MONGODB_URI);
    console.log("Connected to MongoDB");

    // Index files in the data directory
    const dataDir = path.join(__dirname, "data");
    const fileIndex = await scraper.indexFiles(dataDir);
    console.log("File index created:", fileIndex);

    // Process each file
    for (const fileInfo of fileIndex) {
      console.log(`\nProcessing file: ${fileInfo.filename}`);

      try {
        // Process the file
        const jsonData = await scraper.processFile(fileInfo.path);

        // Handle different data structures
        let products;
        if (Array.isArray(jsonData)) {
          products = jsonData;
        } else if (jsonData.products && Array.isArray(jsonData.products)) {
          products = jsonData.products;
        } else if (jsonData.items && Array.isArray(jsonData.items)) {
          products = jsonData.items;
        } else {
          console.error(
            "Unexpected data structure in file:",
            fileInfo.filename
          );
          continue;
        }

        console.log(
          `Found ${products.length} products in ${fileInfo.filename}`
        );

        // Insert the products
        await insertProducts(products);

        // Log proxy usage
        console.log(`Current proxy: ${scraper.proxy.host}`);
        console.log(
          `Requests made with current proxy: ${scraper.requestCount}`
        );
      } catch (error) {
        console.error(`Error processing file ${fileInfo.filename}:`, error);
        continue;
      }
    }

    // Close the MongoDB connection
    await mongoose.connection.close();
    console.log("MongoDB connection closed");
  } catch (error) {
    console.error("Error in main function:", error);
    process.exit(1);
  }
};

// Run the main function
main();
