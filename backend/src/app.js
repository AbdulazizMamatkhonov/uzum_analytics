const express = require("express");
const cors = require("cors");
const routes = require("./routes");

const app = express();

// Enable CORS for frontend requests
app.use(cors());

// Parse JSON bodies
app.use(express.json());

// Use routes
app.use(routes);

module.exports = app;
