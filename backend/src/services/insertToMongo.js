const fs = require("fs");
const Product = require("../models/product.model");

const DEFAULT_CHUNK = 500;

function buildUpsertOps(items) {
  const now = new Date();
  return items.map((item) => {
    const { firstSeenAt: _drop, ...rest } = item;
    return {
      updateOne: {
        filter: { id: item.id },
        update: {
          $set: rest,
          $setOnInsert: { firstSeenAt: now },
        },
        upsert: true,
      },
    };
  });
}

/**
 * Chunked bulk upsert for ingest hot path.
 */
async function insertProductsBulk(items, options = {}) {
  const chunkSize = options.chunkSize || DEFAULT_CHUNK;
  if (!Array.isArray(items) || items.length === 0) {
    return { ok: 0 };
  }
  let matched = 0;
  let upserted = 0;
  let modified = 0;
  for (let i = 0; i < items.length; i += chunkSize) {
    const chunk = items.slice(i, i + chunkSize);
    const ops = buildUpsertOps(chunk);
    const result = await Product.bulkWrite(ops, { ordered: false });
    matched += result.matchedCount;
    upserted += result.upsertedCount;
    modified += result.modifiedCount;
  }
  console.log(
    `✅ Bulk upsert chunks: matched ${matched}, upserted ${upserted}, modified ${modified}`
  );
  return { matched, upserted, modified };
}

async function insertToMongo(filteredFilePath) {
  try {
    const rawData = fs.readFileSync(filteredFilePath, "utf8");
    const parsed = JSON.parse(rawData);

    const parsedData = parsed.products;

    if (!Array.isArray(parsedData)) {
      console.error("❌ `products` must be an array.");
      return;
    }

    console.log(`\n📥 Upserting ${parsedData.length} items into MongoDB...`);
    await insertProductsBulk(parsedData, { chunkSize: DEFAULT_CHUNK });
  } catch (error) {
    console.error("❌ Failed to upsert data into MongoDB:", error.message);
  }
}

module.exports = insertToMongo;
module.exports.insertProductsBulk = insertProductsBulk;
