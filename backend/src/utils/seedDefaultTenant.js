const Tenant = require("../models/tenant.model");

async function seedDefaultTenant() {
  const existing = await Tenant.findOne({ name: "default" });
  if (existing) return existing;

  const apiKey =
    process.env.DEFAULT_API_KEY || "dev-tenant-key-change-in-production";

  const tenant = await Tenant.create({
    name: "default",
    apiKey,
    maxConcurrentJobs: parseInt(process.env.DEFAULT_TENANT_MAX_JOBS || "3", 10),
    dailyProductBudget: parseInt(
      process.env.DEFAULT_TENANT_DAILY_BUDGET || "500000",
      10
    ),
  });
  console.log(`✅ Seeded default tenant (API key: ${apiKey})`);
  return tenant;
}

module.exports = seedDefaultTenant;
