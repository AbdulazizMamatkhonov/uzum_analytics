const crypto = require("crypto");
const ScrapeJob = require("../models/scrapeJob.model");
const Tenant = require("../models/tenant.model");
const checkpointService = require("./checkpointService");

const SCHEMA_VERSION = process.env.DATA_SCHEMA_VERSION || "1";

function buildContentKey(categoryId, searchType) {
  return crypto
    .createHash("sha256")
    .update(`${categoryId}|${searchType}|${SCHEMA_VERSION}`)
    .digest("hex");
}

/**
 * Coalesce: reuse active job for identical scope (fairness: one origin run).
 */
async function createOrAttachScrapeJob({
  categoryId,
  searchType,
  tenantId,
  freshnessMs = 60 * 60 * 1000,
}) {
  const contentKey = buildContentKey(categoryId, searchType);
  const scopeKey = checkpointService.buildScopeKey(tenantId, categoryId, searchType);

  const existing = await ScrapeJob.findOne({
    contentKey,
    status: { $in: ["queued", "running"] },
  }).sort({ createdAt: -1 });

  if (existing) {
    existing.attachCount = (existing.attachCount || 1) + 1;
    await existing.save();
    return { job: existing, coalesced: true };
  }

  const pausedJob = await ScrapeJob.findOne({
    contentKey,
    status: "paused",
  }).sort({ createdAt: -1 });

  if (pausedJob) {
    pausedJob.attachCount = (pausedJob.attachCount || 1) + 1;
    await pausedJob.save();
    return { job: pausedJob, coalesced: true, pausedResume: true };
  }

  const recent = await ScrapeJob.findOne({
    contentKey,
    status: "completed",
    finishedAt: { $gte: new Date(Date.now() - freshnessMs) },
  }).sort({ finishedAt: -1 });

  if (recent) {
    return { job: recent, coalesced: true, fromCache: true };
  }

  const job = await ScrapeJob.create({
    scopeKey,
    contentKey,
    categoryId: String(categoryId),
    searchType,
    status: "queued",
    tenantId: tenantId || undefined,
    attachCount: 1,
  });

  return { job, coalesced: false };
}

async function assertTenantJobQuota(tenantId) {
  if (!tenantId) return;
  const tenant = await Tenant.findById(tenantId);
  if (!tenant) return;
  const active = await ScrapeJob.countDocuments({
    tenantId,
    status: { $in: ["queued", "running"] },
  });
  if (active >= tenant.maxConcurrentJobs) {
    const err = new Error("Tenant concurrent job limit reached");
    err.code = "QUOTA_JOBS";
    err.status = 429;
    throw err;
  }
}

module.exports = {
  buildContentKey,
  createOrAttachScrapeJob,
  assertTenantJobQuota,
};
