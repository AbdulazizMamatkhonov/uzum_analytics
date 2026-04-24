const fs = require("fs");
const path = require("path");
const pLimit = require("p-limit").default;
const config = require("../config/config");
const apiService = require("./api");
const checkpointService = require("./checkpointService");
const filter = require("../../scripts/sortByWeeklySales");
const insertToMongo = require("./insertToMongo");
const ScrapeJob = require("../models/scrapeJob.model");

const dataDir = path.join(__dirname, "..", "..", "data");

/**
 * Category scrape: JSON file is canonical payload; Mongo checkpoint mirrors progress metadata.
 */
async function runCategoryItemsFetch({
  categoryId,
  searchType,
  productIds,
  tenantId,
  jobId,
}) {
  let scopeKey;
  try {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const synced = await checkpointService.syncCheckpointFromDisk({
    tenantId,
    categoryId,
    searchType,
    productIds,
  });
  scopeKey = synced.scopeKey;
  const { currentData, dataFilePath } = synced;

  const filePath = dataFilePath;
  const products = currentData.products;
  const scrapedIds = new Set(products.map((p) => p.id));
  const remainingProductIds = productIds.filter((id) => !scrapedIds.has(id));

  console.log(
    `\n🔍 Resuming: ${remainingProductIds.length} products remaining (${scopeKey})`
  );

  const maxConcurrent = config.PARALLEL_REQUESTS || 5;
  const limit = pLimit(maxConcurrent);
  const batchSize = config.BATCH_SIZE || 10;

  let completedCount = currentData.completedProducts;
  let failedCount = currentData.failedProducts;
  let lastProgressUpdate = Date.now();
  const progressUpdateInterval = 5000;

  const persist = async () => {
    currentData.products = products;
    currentData.completedProducts = completedCount;
    currentData.failedProducts = failedCount;
    currentData.lastUpdate = new Date().toISOString();
    fs.writeFileSync(filePath, JSON.stringify(currentData, null, 2));
    await checkpointService.updateCheckpointMeta(scopeKey, {
      completedProducts: completedCount,
      failedProducts: failedCount,
      totalProducts: productIds.length,
    });
  };

  for (let i = 0; i < remainingProductIds.length; i += batchSize) {
    if (jobId) {
      const j = await ScrapeJob.findById(jobId)
        .select("pauseRequested status")
        .lean();
      if (j?.status === "cancelled") {
        await persist();
        currentData.status = "stopped";
        fs.writeFileSync(filePath, JSON.stringify(currentData, null, 2));
        await checkpointService.updateCheckpointMeta(scopeKey, {
          completedProducts: completedCount,
          failedProducts: failedCount,
          totalProducts: productIds.length,
        });
        await ScrapeJob.findByIdAndUpdate(jobId, {
          progress: {
            total: productIds.length,
            completed: completedCount,
            failed: failedCount,
          },
        });
        return {
          productIds,
          products,
          totalProducts: completedCount,
          failedProducts: failedCount,
          duration: `${Date.now() - currentData.startTime}ms`,
          filePath,
          scopeKey,
          status: "cancelled",
        };
      }
      if (j?.pauseRequested) {
        await persist();
        currentData.status = "paused";
        fs.writeFileSync(filePath, JSON.stringify(currentData, null, 2));
        await checkpointService.updateCheckpointMeta(scopeKey, {
          completedProducts: completedCount,
          failedProducts: failedCount,
          totalProducts: productIds.length,
        });
        await ScrapeJob.findByIdAndUpdate(jobId, {
          status: "paused",
          pauseRequested: false,
          progress: {
            total: productIds.length,
            completed: completedCount,
            failed: failedCount,
          },
        });
        return {
          productIds,
          products,
          totalProducts: completedCount,
          failedProducts: failedCount,
          duration: `${Date.now() - currentData.startTime}ms`,
          filePath,
          scopeKey,
          status: "paused",
        };
      }
    }

    const batch = remainingProductIds.slice(i, i + batchSize);
    const batchPromises = batch.map((productId) =>
      limit(async () => {
        try {
          const productDetails = await apiService.fetchProductDetails(productId);
          if (productDetails) {
            products.push(productDetails);
            completedCount++;
          } else {
            failedCount++;
          }

          await persist();

          const now = Date.now();
          if (now - lastProgressUpdate >= progressUpdateInterval) {
            const totalDone = completedCount + failedCount;
            const progress = ((totalDone / productIds.length) * 100).toFixed(1);
            console.log(
              `\n📊 Progress: ${progress}% (${totalDone}/${productIds.length} products)`
            );
            console.log(
              `✅ Completed: ${completedCount} | ❌ Failed: ${failedCount}`
            );
            lastProgressUpdate = now;
          }
        } catch (error) {
          failedCount++;
          await persist();
        }
      })
    );

    await Promise.all(batchPromises);
  }

  const endTime = Date.now();
  const duration = endTime - currentData.startTime;
  console.log(`\n⏱️ Category items fetch completed in ${duration}ms`);
  console.log(
    `✅ Successfully fetched ${completedCount} products (${failedCount} failed)`
  );

  currentData.endTime = endTime;
  currentData.duration = `${duration}ms`;
  currentData.status = "completed";
  fs.writeFileSync(filePath, JSON.stringify(currentData, null, 2));

  await checkpointService.markCheckpointCompleted(scopeKey, {
    completedProducts: completedCount,
    failedProducts: failedCount,
    totalProducts: productIds.length,
  });

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const saveFilePath = `category_${categoryId}_${timestamp}`;
  const sortedDir = path.join(dataDir, "sorted");
  if (!fs.existsSync(sortedDir)) {
    fs.mkdirSync(sortedDir, { recursive: true });
  }
  const filteredPath = path.join(sortedDir, `${saveFilePath}_sorted.json`);
  await filter(filePath, filteredPath);
  await insertToMongo(filteredPath);

  if (jobId) {
    await ScrapeJob.findByIdAndUpdate(jobId, {
      status: "completed",
      finishedAt: new Date(),
      progress: {
        total: productIds.length,
        completed: completedCount,
        failed: failedCount,
      },
    });
  }

  return {
    productIds,
    products,
    totalProducts: completedCount,
    failedProducts: failedCount,
    duration: `${duration}ms`,
    filePath,
    scopeKey,
    status: "completed",
  };
  } catch (err) {
    if (scopeKey) {
      await checkpointService.markCheckpointFailed(scopeKey, err.message);
    }
    if (jobId) {
      await ScrapeJob.findByIdAndUpdate(jobId, {
        status: "failed",
        error: err.message,
        finishedAt: new Date(),
      });
    }
    throw err;
  }
}

module.exports = { runCategoryItemsFetch };
