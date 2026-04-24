const IORedis = require("ioredis");
const { Queue } = require("bullmq");

let sharedConnection;
let scrapeQueue;

function redisEnabled() {
  return Boolean(process.env.REDIS_URL);
}

function getConnection() {
  if (!redisEnabled()) return null;
  if (!sharedConnection) {
    sharedConnection = new IORedis(process.env.REDIS_URL, {
      maxRetriesPerRequest: null,
    });
  }
  return sharedConnection;
}

function getScrapeQueue() {
  const conn = getConnection();
  if (!conn) return null;
  if (!scrapeQueue) {
    scrapeQueue = new Queue("scrape", { connection: conn });
  }
  return scrapeQueue;
}

async function closeQueue() {
  if (scrapeQueue) {
    await scrapeQueue.close();
    scrapeQueue = null;
  }
  if (sharedConnection) {
    await sharedConnection.quit();
    sharedConnection = null;
  }
}

module.exports = {
  getScrapeQueue,
  redisEnabled,
  closeQueue,
};
