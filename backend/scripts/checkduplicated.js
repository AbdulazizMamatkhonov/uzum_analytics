const fs = require("fs");

function checkDuplicates(products) {
  const seenIds = new Set();
  const duplicates = [];

  for (const product of products) {
    if (seenIds.has(product.id)) {
      duplicates.push(product.id); // Add to duplicates if it's already seen
    } else {
      seenIds.add(product.id); // Otherwise, add to the set of seen IDs
    }
  }

  return duplicates;
}

async function checkDuplicatesInFile(filePath) {
  try {
    const rawData = fs.readFileSync(filePath, "utf8");
    const parsedData = JSON.parse(rawData);

    if (!Array.isArray(parsedData.products)) {
      console.error("❌ The JSON data does not contain an array of products.");
      return;
    }

    const duplicates = checkDuplicates(parsedData.products);

    if (duplicates.length > 0) {
      console.log(`Found duplicate product IDs: ${duplicates.join(", ")}`);
    } else {
      console.log("No duplicates found.");
    }
  } catch (error) {
    console.error("❌ Failed to read or parse the JSON file:", error.message);
  }
}

// Usage example
const filePath =
  "../data/sorted/category_15718_2025-04-17T09-12-58-734Z_sorted.json"; // Path to your JSON file
checkDuplicatesInFile(filePath);
