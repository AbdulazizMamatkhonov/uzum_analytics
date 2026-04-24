const mongoose = require("mongoose");

const skuSchema = new mongoose.Schema({
  id: Number,
  sellPrice: Number,
  properties: mongoose.Schema.Types.Mixed,
});

const sellerSchema = new mongoose.Schema({
  accountId: Number,
  legalRecords: [
    {
      name: String,
      value: String,
    },
  ],
});

const shopSchema = new mongoose.Schema({
  id: Number,
  title: String,
  shortTitle: String,
  url: String,
  rating: Number,
  ordersQuantity: Number,
  feedbackQuantity: Number,
  official: Boolean,
  seller: sellerSchema,
});

const productSchema = new mongoose.Schema({
  id: { type: Number, unique: true },
  firstSeenAt: { type: Date, index: true },
  title: String,
  description: String,
  shortDescription: String,
  rating: Number,
  ordersQuantity: Number,
  feedbackQuantity: Number,
  minFullPrice: Number,
  minSellPrice: Number,
  favorite: Boolean,
  shop: shopSchema,
  originality: Boolean,
  skus: [skuSchema],
  weeklySales: Number,
  category: String,
});

productSchema.index({ "shop.id": 1 });
productSchema.index({ category: 1 });

module.exports = mongoose.model("Product", productSchema);
