const fs = require("fs");
const path = require("path");
const ScrapeCheckpoint = require("../models/scrapeCheckpoint.model");

const dataDir = path.join(__dirname, "..", "..", "data");

function buildScopeKey(tenantId, categoryId, searchType) {
  const t = tenantId ? String(tenantId) : "global";
  return `${t}:${categoryId}:${searchType}`;
}

function defaultDataPath(categoryId) {
  return path.join(dataDir, `category_${categoryId}.json`);
}

/**
 * Ensure Mongo metadata row exists and points at the JSON payload file.
 */
async function syncCheckpointFromDisk({
  tenantId,
  categoryId,
  searchType,
  productIds,
}) {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const scopeKey = buildScopeKey(tenantId, categoryId, searchType);
  const dataFilePath = defaultDataPath(categoryId);

  let currentData;
  if (fs.existsSync(dataFilePath)) {
    const raw = fs.readFileSync(dataFilePath, "utf8");
    currentData = JSON.parse(raw);
    currentData.products ??= [];
    currentData.completedProducts ??= 0;
    currentData.failedProducts ??= 0;
    currentData.startTime ??= Date.now();
    currentData.productIds ??= productIds;
  } else {
    currentData = {
      categoryId,
      timestamp: new Date().toISOString(),
      startTime: Date.now(),
      totalProducts: productIds.length,
      productIds,
      products: [],
      completedProducts: 0,
      failedProducts: 0,
    };
    fs.writeFileSync(dataFilePath, JSON.stringify(currentData, null, 2));
  }

  await ScrapeCheckpoint.findOneAndUpdate(
    { scopeKey },
    {
      scopeKey,
      categoryId: String(categoryId),
      searchType,
      dataFilePath,
      totalProducts: (currentData.productIds || productIds).length,
      completedProducts: currentData.completedProducts,
      failedProducts: currentData.failedProducts,
      status: currentData.status === "completed" ? "completed" : "running",
      tenantId: tenantId || undefined,
    },
    { upsert: true, new: true }
  );

  return { currentData, dataFilePath, scopeKey: String(scopeKey) };
}

async function updateCheckpointMeta(scopeKey, patch) {
  return ScrapeCheckpoint.findOneAndUpdate(
    { scopeKey },
    { $set: patch },
    { new: true }
  );
}

async function markCheckpointCompleted(scopeKey, patch = {}) {
  return ScrapeCheckpoint.findOneAndUpdate(
    { scopeKey },
    { $set: { status: "completed", ...patch } },
    { new: true }
  );
}

async function markCheckpointFailed(scopeKey, message) {
  return ScrapeCheckpoint.findOneAndUpdate(
    { scopeKey },
    { $set: { status: "failed", lastError: message } },
    { new: true }
  );
}

module.exports = {
  buildScopeKey,
  defaultDataPath,
  syncCheckpointFromDisk,
  updateCheckpointMeta,
  markCheckpointCompleted,
  markCheckpointFailed,
};
