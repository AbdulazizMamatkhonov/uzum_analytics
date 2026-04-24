const Tenant = require("../models/tenant.model");

/**
 * Optional X-API-Key → tenant. Missing key uses default tenant (first by name).
 */
async function tenantContext(req, res, next) {
  try {
    const key = req.headers["x-api-key"];
    if (key) {
      const tenant = await Tenant.findOne({ apiKey: key });
      if (!tenant) {
        return res.status(401).json({ message: "Invalid API key" });
      }
      req.tenant = tenant;
      return next();
    }

    const def = await Tenant.findOne({ name: "default" });
    req.tenant = def;
    next();
  } catch (e) {
    next(e);
  }
}

module.exports = { tenantContext };
