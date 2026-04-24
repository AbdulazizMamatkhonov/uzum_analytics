const ScrapeJob = require("../models/scrapeJob.model");
const Tenant = require("../models/tenant.model");
const jobService = require("../services/jobService");
const { getScrapeQueue, redisEnabled } = require("../queue/scrapeQueue");
const { processCategoryScrapeJob } = require("../services/jobProcessor");

function tenantJobFilter(tenant, jobId) {
  if (!tenant?._id) {
    return { _id: jobId };
  }
  return {
    _id: jobId,
    $or: [{ tenantId: tenant._id }, { tenantId: null }],
  };
}

async function postScrapeCategory(req, res) {
  try {
    const { categoryId } = req.body;
    if (!categoryId) {
      return res.status(400).json({ message: "categoryId is required" });
    }

    const searchType = /^[0-9]+$/.test(String(categoryId))
      ? "category"
      : "text";

    await jobService.assertTenantJobQuota(req.tenant?._id);

    const { job, coalesced, fromCache, pausedResume } =
      await jobService.createOrAttachScrapeJob({
        categoryId,
        searchType,
        tenantId: req.tenant?._id,
      });

    if (pausedResume) {
      return res.status(202).json({
        jobId: job._id,
        status: "paused",
        coalesced: true,
        pausedResume: true,
        message: "A paused scrape exists for this scope; call POST /api/jobs/:id/resume",
      });
    }

    if (fromCache) {
      return res.status(200).json({
        jobId: job._id,
        status: job.status,
        cached: true,
        message:
          "A scrape for this scope finished recently; reuse this job or run GET /api/jobs/:id",
      });
    }

    if (coalesced) {
      return res.status(202).json({
        jobId: job._id,
        status: job.status,
        coalesced: true,
        message: "Attached to an in-flight scrape for the same scope",
      });
    }

    const payload = {
      mongoJobId: String(job._id),
      categoryId,
      searchType,
      tenantId: req.tenant?._id ? String(req.tenant._id) : undefined,
    };

    const q = getScrapeQueue();
    if (q) {
      const priority = req.tenant?.jobPriority ?? 10;
      await q.add("category", payload, {
        jobId: String(job._id),
        priority,
      });
      return res.status(202).json({
        jobId: job._id,
        status: "queued",
        mode: "bullmq",
      });
    }

    setImmediate(() => {
      processCategoryScrapeJob(payload).catch((err) =>
        console.error("[job] inline scrape failed:", err.message)
      );
    });

    return res.status(202).json({
      jobId: job._id,
      status: "queued",
      mode: "inline-async",
      hint: redisEnabled()
        ? undefined
        : "Set REDIS_URL and run `npm run worker` for dedicated workers",
    });
  } catch (e) {
    if (e.code === "QUOTA_JOBS") {
      return res.status(e.status || 429).json({ message: e.message });
    }
    console.error(e);
    return res.status(500).json({ message: e.message });
  }
}

async function getJob(req, res) {
  try {
    const job = await ScrapeJob.findOne(tenantJobFilter(req.tenant, req.params.id));
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }
    return res.json(job);
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
}

async function cancelJob(req, res) {
  try {
    const job = await ScrapeJob.findOne(tenantJobFilter(req.tenant, req.params.id));
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }
    if (!["queued", "running", "paused"].includes(job.status)) {
      return res.status(400).json({
        message: "Only queued, running, or paused jobs can be cancelled",
      });
    }
    await job.updateOne({
      status: "cancelled",
      pauseRequested: false,
      finishedAt: new Date(),
    });
    const q = getScrapeQueue();
    if (q) {
      await q.remove(String(job._id)).catch(() => {});
    }
    return res.json({ ok: true, jobId: job._id, status: "cancelled" });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
}

async function pauseJob(req, res) {
  try {
    const job = await ScrapeJob.findOne(tenantJobFilter(req.tenant, req.params.id));
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }
    if (job.status === "queued") {
      await job.updateOne({
        status: "paused",
        pauseRequested: false,
      });
      const q = getScrapeQueue();
      if (q) {
        await q.remove(String(job._id)).catch(() => {});
      }
      return res.json({ ok: true, jobId: job._id, status: "paused" });
    }
    if (job.status === "running") {
      await job.updateOne({ pauseRequested: true });
      return res.json({
        ok: true,
        jobId: job._id,
        status: "running",
        pauseRequested: true,
      });
    }
    return res.status(400).json({ message: "Job cannot be paused in its current state" });
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
}

async function resumeJob(req, res) {
  try {
    const job = await ScrapeJob.findOne(tenantJobFilter(req.tenant, req.params.id));
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }
    if (job.status !== "paused") {
      return res.status(400).json({ message: "Only paused jobs can be resumed" });
    }

    await jobService.assertTenantJobQuota(req.tenant?._id);

    await job.updateOne({
      status: "queued",
      pauseRequested: false,
      finishedAt: null,
    });

    const payload = {
      mongoJobId: String(job._id),
      categoryId: job.categoryId,
      searchType: job.searchType || "category",
      tenantId: job.tenantId ? String(job.tenantId) : undefined,
    };

    let priority = 10;
    if (job.tenantId) {
      const tenant = await Tenant.findById(job.tenantId).select("jobPriority");
      if (tenant?.jobPriority != null) {
        priority = tenant.jobPriority;
      }
    }

    const q = getScrapeQueue();
    if (q) {
      await q.add("category", payload, {
        jobId: String(job._id),
        priority,
      });
      return res.status(202).json({
        ok: true,
        jobId: job._id,
        status: "queued",
        mode: "bullmq",
      });
    }

    setImmediate(() => {
      processCategoryScrapeJob(payload).catch((err) =>
        console.error("[job] inline resume failed:", err.message)
      );
    });

    return res.status(202).json({
      ok: true,
      jobId: job._id,
      status: "queued",
      mode: "inline-async",
    });
  } catch (e) {
    if (e.code === "QUOTA_JOBS") {
      return res.status(e.status || 429).json({ message: e.message });
    }
    return res.status(500).json({ message: e.message });
  }
}

module.exports = {
  postScrapeCategory,
  getJob,
  cancelJob,
  pauseJob,
  resumeJob,
};
