/**
 * BullMQ worker: set REDIS_URL and run `npm run worker` alongside the API.
 */
const IORedis = require("ioredis");
const { Worker } = require("bullmq");
const connectDB = require("./src/config/connectDB");
const { processCategoryScrapeJob } = require("./src/services/jobProcessor");

if (!process.env.REDIS_URL) {
  console.error("REDIS_URL is required for the worker process.");
  process.exit(1);
}

const connection = new IORedis(process.env.REDIS_URL, {
  maxRetriesPerRequest: null,
});

async function main() {
  await connectDB();

  new Worker(
    "scrape",
    async (job) => {
      if (job.name === "category") {
        await processCategoryScrapeJob(job.data);
      }
    },
    { connection, concurrency: parseInt(process.env.WORKER_CONCURRENCY || "1", 10) }
  );

  console.log("✅ Scrape worker listening on queue `scrape`");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
