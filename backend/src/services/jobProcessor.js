const apiService = require("./api");
const { runCategoryItemsFetch } = require("./categoryFetchRunner");
const ScrapeJob = require("../models/scrapeJob.model");

async function processCategoryScrapeJob(data) {
  const { mongoJobId, categoryId, searchType, tenantId } = data;

  await ScrapeJob.findByIdAndUpdate(mongoJobId, {
    status: "running",
    startedAt: new Date(),
  });

  try {
    const productIds = await apiService.getAllCategoryProductIds(
      categoryId,
      searchType || "category"
    );

    const result = await runCategoryItemsFetch({
      categoryId,
      searchType: searchType || "category",
      productIds,
      tenantId: tenantId || undefined,
      jobId: mongoJobId,
    });

    if (
      result?.status === "paused" ||
      result?.status === "cancelled"
    ) {
      return;
    }
  } catch (e) {
    await ScrapeJob.findByIdAndUpdate(mongoJobId, {
      status: "failed",
      error: e.message,
      finishedAt: new Date(),
    });
    throw e;
  }
}

module.exports = { processCategoryScrapeJob };
