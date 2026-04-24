const fs = require("fs");
const path = require("path");
const config = require("../config/config");
const { getRedis } = require("./redisClient");

const REDIS_KEY_GLOBAL = "auth:token:global";
const TOKEN_TTL_SEC = 55 * 60;

function tokenFilePath() {
  return path.join(__dirname, "..", "..", config.TOKEN_FILE);
}

/**
 * Read token payload from Redis (preferred) or token.json fallback.
 */
async function loadTokenPayload() {
  const redis = await getRedis();
  if (redis) {
    const raw = await redis.get(REDIS_KEY_GLOBAL);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {
        /* fall through */
      }
    }
  }
  const p = tokenFilePath();
  if (fs.existsSync(p)) {
    try {
      return JSON.parse(fs.readFileSync(p, "utf8"));
    } catch {
      return null;
    }
  }
  return null;
}

async function saveTokenPayload(payload) {
  const redis = await getRedis();
  if (redis) {
    await redis.set(
      REDIS_KEY_GLOBAL,
      JSON.stringify(payload),
      "EX",
      TOKEN_TTL_SEC
    );
  }
  const p = tokenFilePath();
  fs.writeFileSync(p, JSON.stringify(payload, null, 2));
}

/**
 * Per-proxy lane key for Phase D (optional).
 */
function redisKeyForProxy(proxyId) {
  return `auth:token:proxy:${proxyId}`;
}

async function loadTokenForProxy(proxyId) {
  if (!proxyId) return loadTokenPayload();
  const redis = await getRedis();
  if (redis) {
    const raw = await redis.get(redisKeyForProxy(proxyId));
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {
        /* fall through */
      }
    }
  }
  return loadTokenPayload();
}

async function saveTokenForProxy(proxyId, payload) {
  if (!proxyId) return saveTokenPayload(payload);
  const redis = await getRedis();
  if (redis) {
    await redis.set(
      redisKeyForProxy(proxyId),
      JSON.stringify(payload),
      "EX",
      TOKEN_TTL_SEC
    );
  }
  await saveTokenPayload(payload);
}

async function invalidate() {
  const redis = await getRedis();
  if (redis) {
    await redis.del(REDIS_KEY_GLOBAL);
    const keys = await redis.keys("auth:token:proxy:*");
    if (keys.length) await redis.del(...keys);
  }
  const p = tokenFilePath();
  if (fs.existsSync(p)) {
    try {
      fs.unlinkSync(p);
    } catch {
      /* ignore */
    }
  }
}

module.exports = {
  loadTokenPayload,
  saveTokenPayload,
  loadTokenForProxy,
  saveTokenForProxy,
  redisKeyForProxy,
  invalidate,
};
