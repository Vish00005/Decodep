const mongoose = require('mongoose');
const { MONGO_URI } = require('./env');

async function connectDB() {
  mongoose.set('strictQuery', true);
  await mongoose.connect(MONGO_URI);
  console.log(`[DB] Connected to MongoDB: ${MONGO_URI}`);
}

module.exports = { connectDB };
