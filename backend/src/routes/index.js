const express = require("express");
const scraperRoutes = require("./scraperRoutes");
const exportRoutes = require("./exportRoutes");
const productRoutes = require("./productRoutes");
const jobRoutes = require("./jobRoutes");
const { tenantContext } = require("../middleware/tenantContext");

const router = express.Router();

router.use(tenantContext);

router.use("/api", scraperRoutes);
router.use("/api/export", exportRoutes);
router.use("/api/products", productRoutes);
router.use("/api/jobs", jobRoutes);
module.exports = router;
