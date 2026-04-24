const express = require("express");
const cors = require("cors");
const routes = require("./src/routes");
const connectDB = require("./src/config/connectDB");
const { closeQueue } = require("./src/queue/scrapeQueue");
const { closeRedis } = require("./src/services/redisClient");

const app = express();

app.use(cors());
app.use(express.json());

app.use(routes);

const PORT = process.env.PORT || 4000;

/** @type {import('http').Server | undefined} */
let server;

async function gracefulShutdown(signal) {
  console.log(`Received ${signal}. Gracefully shutting down...`);

  await new Promise((resolve) => {
    if (!server) {
      resolve();
      return;
    }
    if (typeof server.closeAllConnections === "function") {
      server.closeAllConnections();
    }
    server.close(() => {
      console.log("HTTP server closed.");
      resolve();
    });
    setTimeout(resolve, 3000);
  });

  try {
    await closeQueue();
    await closeRedis();
    const scraperService = require("./src/services/scraper");
    const fileUtils = require("./src/utils/fileUtils");
    scraperService.stop();
    await fileUtils.flushRemainingData();
  } catch (e) {
    console.error("Shutdown cleanup error:", e.message);
  }

  console.log("Shutdown complete.");
  process.exit(0);
}

process.once("SIGINT", () => gracefulShutdown("SIGINT"));
process.once("SIGTERM", () => gracefulShutdown("SIGTERM"));

async function boot() {
  try {
    await connectDB();
  } catch (e) {
    console.error(e);
    process.exit(1);
  }

  server = app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });

  server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
      console.error(
        `Port ${PORT} is already in use. Stop the other process (e.g. another terminal running the backend) or set PORT to a free port.`
      );
      process.exit(1);
    }
    throw err;
  });
}

boot();
