const mongoose = require("mongoose");

/**
 * Queryable scrape run metadata. Full product payloads stay on disk (category_*.json)
 * to avoid MongoDB 16MB document limits on large catalogs.
 */
const scrapeCheckpointSchema = new mongoose.Schema(
  {
    scopeKey: { type: String, required: true, unique: true },
    categoryId: { type: String, required: true },
    searchType: { type: String, enum: ["category", "text"], default: "category" },
    dataFilePath: { type: String, required: true },
    totalProducts: { type: Number, default: 0 },
    completedProducts: { type: Number, default: 0 },
    failedProducts: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ["running", "completed", "failed", "paused"],
      default: "running",
    },
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", index: true },
    lastError: { type: String },
  },
  { timestamps: true }
);

scrapeCheckpointSchema.index({ categoryId: 1, status: 1 });

module.exports = mongoose.model("ScrapeCheckpoint", scrapeCheckpointSchema);
