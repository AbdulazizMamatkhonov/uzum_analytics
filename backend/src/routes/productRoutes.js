/** Read-heavy product API — keep separate from scrape workers for horizontal scaling. */
const express = require("express");
const router = express.Router();
const Product = require("../models/product.model");

// GET /api/products?page=1&limit=10
router.get("/get-products", async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const [products, total] = await Promise.all([
      Product.find({})
        .sort({ weeklySales: -1 }) // Sort by weeklySales DESC
        .skip(skip)
        .limit(limit),
      Product.countDocuments(),
    ]);

    res.json({
      page,
      totalPages: Math.ceil(total / limit),
      totalItems: total,
      products,
    });
  } catch (error) {
    console.error("❌ Error fetching products:", error.message);
    res.status(500).json({ error: "Server error" });
  }
});

// Get products by category with pagination and search
router.get("/category/:categoryId", async (req, res) => {
  try {
    const { categoryId } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const searchQuery = req.query.search || "";
    const skip = (page - 1) * limit;

    console.log("Backend - Search Query:", searchQuery);
    console.log("Backend - Category ID:", categoryId);

    // Build the query
    const query = {
      category: categoryId,
    };

    // Add search condition if search query exists
    if (searchQuery) {
      query.title = { $regex: searchQuery, $options: "i" };
    }

    console.log("Backend - Final Query:", JSON.stringify(query));

    // Get total count for pagination
    const total = await Product.countDocuments(query);
    console.log("Backend - Total Results:", total);

    // Get paginated products
    const products = await Product.find(query)
      .sort({ weeklySales: -1 })
      .skip(skip)
      .limit(limit)
      .select(
        "id title minSellPrice minFullPrice rating ordersQuantity weeklySales shop"
      );

    console.log("Backend - Found Products:", products.length);

    res.json({
      products,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Error fetching products:", error);
    res.status(500).json({ error: "Failed to fetch products" });
  }
});

// Get detailed product information
router.get("/detail/:productId", async (req, res) => {
  try {
    const { productId } = req.params;

    // Validate that productId is a valid number
    const parsedId = parseInt(productId);
    if (isNaN(parsedId)) {
      return res.status(400).json({ error: "Invalid product ID" });
    }

    const product = await Product.findOne({ id: parsedId }).select(
      "-__v -createdAt -updatedAt"
    );

    if (!product) {
      return res.status(404).json({ error: "Product not found" });
    }

    res.json(product);
  } catch (error) {
    console.error("Error fetching product details:", error);
    res.status(500).json({ error: "Failed to fetch product details" });
  }
});

// Get top selling products
router.get("/top-selling", async (req, res) => {
  try {
    const { limit = 20 } = req.query;
    const limitNumber = parseInt(limit);

    const products = await Product.find()
      .sort({ weeklySales: -1 })
      .limit(limitNumber)
      .select(
        "id title minSellPrice minFullPrice rating ordersQuantity weeklySales shop.title shop.rating shop.official"
      );

    res.json(products);
  } catch (error) {
    console.error("Error fetching top selling products:", error);
    res.status(500).json({ error: "Failed to fetch top selling products" });
  }
});

// Get products with filters
router.get("/filtered/:categoryId", async (req, res) => {
  try {
    const { categoryId } = req.params;
    const {
      minPrice,
      maxPrice,
      minRating,
      officialOnly,
      page = 1,
      limit = 20,
    } = req.query;

    const query = { "category.id": parseInt(categoryId) };

    // Apply filters if provided
    if (minPrice) query.minSellPrice = { $gte: parseFloat(minPrice) };
    if (maxPrice)
      query.minSellPrice = {
        ...query.minSellPrice,
        $lte: parseFloat(maxPrice),
      };
    if (minRating) query.rating = { $gte: parseFloat(minRating) };
    if (officialOnly === "true") query["shop.official"] = true;

    const pageNumber = parseInt(page);
    const limitNumber = parseInt(limit);
    const skip = (pageNumber - 1) * limitNumber;

    const products = await Product.find(query)
      .sort({ weeklySales: -1 })
      .skip(skip)
      .limit(limitNumber)
      .select(
        "id title minSellPrice minFullPrice rating ordersQuantity weeklySales shop.title shop.rating shop.official"
      );

    const total = await Product.countDocuments(query);

    res.json({
      products,
      pagination: {
        total,
        page: pageNumber,
        limit: limitNumber,
        totalPages: Math.ceil(total / limitNumber),
      },
    });
  } catch (error) {
    console.error("Error fetching filtered products:", error);
    res.status(500).json({ error: "Failed to fetch filtered products" });
  }
});

// Get distinct categories
router.get("/product-categories", async (req, res) => {
  try {
    const categories = await Product.aggregate([
      {
        $group: {
          _id: "$category",
        },
      },
      {
        $project: {
          _id: 0,
          title: "$_id",
        },
      },
      {
        $match: {
          title: { $ne: null, $ne: "" },
        },
      },
      {
        $sort: { title: 1 },
      },
    ]);

    res.json(categories);
  } catch (error) {
    console.error("Error fetching categories:", error);
    res.status(500).json({ error: "Failed to fetch categories" });
  }
});

// Find similar products based on SKU properties
router.get("/similar", async (req, res) => {
  try {
    const { productId, limit = 5 } = req.query;
    const limitNumber = parseInt(limit);

    if (!productId) {
      return res.status(400).json({ error: "Product ID is required" });
    }

    // Get the current product's SKU properties
    const currentProduct = await Product.findOne({
      id: parseInt(productId),
    }).select("skus.properties");

    if (
      !currentProduct ||
      !currentProduct.skus ||
      currentProduct.skus.length === 0
    ) {
      return res
        .status(404)
        .json({ error: "Product not found or no SKUs available" });
    }

    const currentProperties = currentProduct.skus[0].properties || {};

    // Get all products with SKUs
    const allProducts = await Product.find({
      "skus.properties": { $exists: true, $ne: {} },
    }).select(
      "id title minSellPrice minFullPrice rating ordersQuantity weeklySales shop.title shop.rating shop.official skus.properties"
    );

    // Calculate similarity scores and matched properties
    const productsWithScores = allProducts
      .filter((product) => product.id !== parseInt(productId))
      .map((product) => {
        const productProperties = product.skus[0].properties || {};
        let score = 0;
        let totalProperties = 0;
        const matchedProperties = {};

        // Compare each property
        Object.entries(currentProperties).forEach(([key, value]) => {
          if (productProperties[key] && productProperties[key] === value) {
            score += 1;
            matchedProperties[key] = value;
          }
          totalProperties += 1;
        });

        // Calculate similarity percentage
        const similarity =
          totalProperties > 0 ? (score / totalProperties) * 100 : 0;

        return {
          ...product.toObject(),
          similarity,
          matchedProperties,
        };
      })
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, limitNumber);

    res.json(productsWithScores);
  } catch (error) {
    console.error("Error finding similar products:", error);
    res.status(500).json({ error: "Failed to find similar products" });
  }
});

// Get products by shop
router.get("/shop/:shopId", async (req, res) => {
  try {
    const { shopId } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    // Build the query
    const query = {
      "shop.id": parseInt(shopId),
    };

    // Get total count for pagination
    const total = await Product.countDocuments(query);

    // Get paginated products
    const products = await Product.find(query)
      .sort({ weeklySales: -1 })
      .skip(skip)
      .limit(limit)
      .select(
        "id title minSellPrice minFullPrice rating ordersQuantity weeklySales shop"
      );

    res.json({
      products,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
      shopInfo: products.length > 0 ? products[0].shop : null,
    });
  } catch (error) {
    console.error("Error fetching shop products:", error);
    res.status(500).json({ error: "Failed to fetch shop products" });
  }
});

module.exports = router;
