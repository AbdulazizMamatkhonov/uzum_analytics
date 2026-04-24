const apiService = require("../services/api");
const proxyService = require("../services/proxyService");

async function testProxyWithProduct() {
  try {
    console.log("🚀 Starting proxy test with product ID 122391...");

    // Initialize proxy service with some free proxies
    await proxyService.initializeProxies();
    console.log("✅ Proxy service initialized");

    // Test all proxies first
    console.log("🔍 Testing available proxies...");
    const workingProxies = await proxyService.testAllProxies();
    console.log(`✅ Found ${workingProxies.length} working proxies`);

    if (workingProxies.length === 0) {
      console.error("❌ No working proxies found!");
      return;
    }

    // Get product details using proxy
    console.log("\n📦 Fetching product details...");
    const product = await apiService.fetchProductDetails("122391");

    if (product) {
      console.log("\n✅ Product details fetched successfully!");
      console.log("Product Info:");
      console.log(`- Title: ${product.title}`);
      console.log(`- Price: ${product.minSellPrice}`);
      console.log(`- Rating: ${product.rating}`);
      console.log(`- Orders: ${product.ordersQuantity}`);
    } else {
      console.error("❌ Failed to fetch product details");
    }
  } catch (error) {
    console.error("❌ Error during test:", error.message);
  }
}

// Run the test
testProxyWithProduct();
