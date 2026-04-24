const express = require("express");
const jobController = require("../controllers/jobController");

const router = express.Router();

router.post("/scrape-category", jobController.postScrapeCategory);
router.get("/:id", jobController.getJob);
router.post("/:id/cancel", jobController.cancelJob);
router.post("/:id/pause", jobController.pauseJob);
router.post("/:id/resume", jobController.resumeJob);

module.exports = router;
