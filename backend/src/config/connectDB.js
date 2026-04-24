const mongoose = require("mongoose");
const seedDefaultTenant = require("../utils/seedDefaultTenant");

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(
      process.env.MONGO_URI || "mongodb://localhost:27017/Graphql-products"
    );
    console.log(`✅ MongoDB connected: ${conn.connection.host}`);
    await seedDefaultTenant();
  } catch (error) {
    console.error(`❌ MongoDB connection error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
