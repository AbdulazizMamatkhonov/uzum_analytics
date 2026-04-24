const mongoose = require("mongoose");

const scrapeJobSchema = new mongoose.Schema(
  {
    scopeKey: { type: String, required: true, index: true },
    contentKey: { type: String, required: true, index: true },
    categoryId: { type: String, required: true },
    searchType: { type: String, enum: ["category", "text"], default: "category" },
    status: {
      type: String,
      enum: ["queued", "running", "paused", "completed", "failed", "cancelled"],
      default: "queued",
      index: true,
    },
    /** Set by API while status is running; worker clears when entering paused. */
    pauseRequested: { type: Boolean, default: false },
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", index: true },
    attachCount: { type: Number, default: 1 },
    progress: {
      total: { type: Number, default: 0 },
      completed: { type: Number, default: 0 },
      failed: { type: Number, default: 0 },
    },
    error: { type: String },
    bullJobId: { type: String },
    startedAt: { type: Date },
    finishedAt: { type: Date },
  },
  { timestamps: true }
);

scrapeJobSchema.index({ contentKey: 1, status: 1 });

module.exports = mongoose.model("ScrapeJob", scrapeJobSchema);
