let client = null;
let connectionPromise = null;

function getRedisUrl() {
  return process.env.REDIS_URL || "";
}

async function getRedis() {
  const url = getRedisUrl();
  if (!url) return null;
  if (client && client.status === "ready") return client;
  if (connectionPromise) return connectionPromise;

  connectionPromise = (async () => {
    try {
      const Redis = require("ioredis");
      client = new Redis(url, {
        maxRetriesPerRequest: null,
        enableReadyCheck: true,
      });
      client.on("error", (e) => console.error("[redis]", e.message));
      return client;
    } catch (e) {
      console.warn("[redis] disabled:", e.message);
      return null;
    }
  })();

  return connectionPromise;
}

async function closeRedis() {
  if (client) {
    await client.quit().catch(() => {});
    client = null;
    connectionPromise = null;
  }
}

module.exports = { getRedis, getRedisUrl, closeRedis };
