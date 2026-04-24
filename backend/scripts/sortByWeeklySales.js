const fs = require("fs");
const path = require("path");

function extractWeeklySales(text) {
  const match = text.match(/Bu haftada (\d+) kishi sotib oldi/);
  return match ? parseInt(match[1], 10) : 0;
}

function simplifyProduct(product) {
  const {
    category,
    characteristics,
    skuList,
    actions,
    attributes,
    price,
    discount,
    reviewsCount,
    sellerName,
    sellerRating,
    ...simplifiedProduct
  } = product;

  const categoryTitle = category?.title || null;

  const skus = (skuList || []).map((sku) => {
    const properties = (sku.properties || []).reduce((acc, prop) => {
      if (prop.filter?.title && prop.name) {
        acc[prop.filter.title] = prop.name;
      }
      return acc;
    }, {});

    return {
      id: sku.id,
      sellPrice: sku.sellPrice,
      properties,
    };
  });

  return {
    ...simplifiedProduct,
    category: categoryTitle,
    skus,
  };
}

async function sortByWeeklySales(inputFile, outputFile) {
  try {
    console.log(`Reading input file: ${inputFile}`);

    // Check if input file exists
    if (!fs.existsSync(inputFile)) {
      throw new Error(`Input file not found: ${inputFile}`);
    }

    const rawData = JSON.parse(fs.readFileSync(inputFile, "utf-8"));

    // Process products
    console.log("Processing products...");
    const products = rawData.products || [];
    console.log(`Found ${products.length} products to process`);

    // Filter and sort products
    const sortedProducts = products
      .map((product) => {
        const weeklySalesText = product.actions?.find(
          (action) =>
            action.type === "MOTIVATION" && action.text.includes("Bu haftada")
        )?.text;

        return {
          ...simplifyProduct(product),
          weeklySales: weeklySalesText
            ? extractWeeklySales(weeklySalesText)
            : 0,
        };
      })
      .sort((a, b) => (b.weeklySales || 0) - (a.weeklySales || 0));

    // Create output directory if it doesn't exist
    const outputDir = path.dirname(outputFile);
    if (!fs.existsSync(outputDir)) {
      console.log(`Creating output directory: ${outputDir}`);
      fs.mkdirSync(outputDir, { recursive: true });
    }

    // Save sorted products
    console.log(`Saving sorted products to: ${outputFile}`);
    fs.writeFileSync(
      outputFile,
      JSON.stringify({ products: sortedProducts }, null, 2)
    );

    // Print statistics
    console.log("\nSorting Statistics:");
    console.log(`Total products processed: ${products.length}`);
    console.log(`Products with weekly sales data: ${sortedProducts.length}`);
    console.log(
      `Products without weekly sales data: ${
        products.length - sortedProducts.length
      }`
    );

    if (sortedProducts.length > 0) {
      console.log("\nTop 5 products by weekly sales:");
      sortedProducts.slice(0, 5).forEach((product, index) => {
        console.log(
          `${index + 1}. ${product.title} - ${
            product.weeklySales
          } sales this week`
        );
      });
    }

    console.log("\nSorting completed successfully!");
  } catch (error) {
    console.error("Error sorting products:", error);
    process.exit(1);
  }
}

module.exports = sortByWeeklySales;
