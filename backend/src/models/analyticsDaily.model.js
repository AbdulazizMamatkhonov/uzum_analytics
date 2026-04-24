const mongoose = require("mongoose");

/**
 * Pre-aggregated daily KPIs (rollups). Populate via batch job from product snapshots.
 */
const analyticsDailySchema = new mongoose.Schema(
  {
    date: { type: String, required: true, index: true },
    marketplace: { type: String, default: "uzum" },
    activeSkuCount: Number,
    revenueSomEstimate: Number,
    unitsSoldEstimate: Number,
    shopsWithSales: Number,
    meta: mongoose.Schema.Types.Mixed,
  },
  { timestamps: true }
);

analyticsDailySchema.index({ date: 1, marketplace: 1 }, { unique: true });

module.exports = mongoose.model("AnalyticsDaily", analyticsDailySchema);
