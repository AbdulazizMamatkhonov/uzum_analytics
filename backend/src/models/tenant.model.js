const mongoose = require("mongoose");

const tenantSchema = new mongoose.Schema(
  {
    name: { type: String, default: "default" },
    apiKey: { type: String, unique: true, sparse: true, index: true },
    maxConcurrentJobs: { type: Number, default: 2 },
    dailyProductBudget: { type: Number, default: 500000 },
    /** BullMQ job priority (lower = higher priority). */
    jobPriority: { type: Number, default: 10 },
    productsProcessedToday: { type: Number, default: 0 },
    budgetResetDay: { type: String },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Tenant", tenantSchema);
