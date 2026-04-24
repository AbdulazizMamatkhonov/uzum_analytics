const mongoose = require("mongoose");
const Product = require("./product.model");
const fs = require("fs");
const path = require("path");

// MongoDB connection URL
const MONGODB_URI = "mongodb://localhost:27017/Graphql-products";

// Function to extract number from text
const extractNumberFromText = (text) => {
  const match = text.match(/\d+/);
  return match ? parseInt(match[0], 10) : 0;
};

// Function to read and parse the product.json file
const readProductData = () => {
  try {
    const filePath = path.join(__dirname, "product.json");
    const data = fs.readFileSync(filePath, "utf8");
    const productData = JSON.parse(data);

    // Extract soldThisWeek from actions
    if (productData.actions && Array.isArray(productData.actions)) {
      const soldText = productData.actions.find(
        (action) =>
          action.text &&
          action.text.includes("Bu haftada") &&
          action.text.includes("kishi sotib oldi")
      );

      if (soldText) {
        productData.soldThisWeek = extractNumberFromText(soldText.text);
        console.log("Found sold text:", soldText.text);
        console.log("Extracted number:", productData.soldThisWeek);
      }
    }

    // Remove the actions field as it's not needed in the database
    delete productData.actions;

    return productData;
  } catch (error) {
    console.error("Error reading product.json:", error);
    process.exit(1);
  }
};

// Function to insert product data
const insertProduct = async (productData) => {
  try {
    // Create a new product instance
    const product = new Product(productData);

    // Save the product to the database
    const savedProduct = await product.save();
    console.log("Product inserted successfully:", savedProduct.id);
    return savedProduct;
  } catch (error) {
    console.error("Error inserting product:", error);
    throw error;
  }
};

// Main function to run the test
const main = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(MONGODB_URI);
    console.log("Connected to MongoDB");

    // Read product data
    const productData = readProductData();
    console.log("Product data loaded successfully");

    // Insert the product
    await insertProduct(productData);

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
