import mongoose from "mongoose";
import { logSafeError } from "../utils/safeErrorLogger.js";

const globalForMongoose = globalThis;

if (!globalForMongoose.__mongooseCache) {
  globalForMongoose.__mongooseCache = { conn: null, promise: null };
}

const connectDB = async () => {
  const cache = globalForMongoose.__mongooseCache;

  if (cache.conn && mongoose.connection.readyState === 1) {
    return cache.conn;
  }

  if (!cache.promise) {
    cache.promise = mongoose
      .connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 })
      .then((mongooseInstance) => {
        if (process.env.NODE_ENV !== "test") {
          console.log("MongoDB connected.");
        }
        return mongooseInstance;
      })
      .catch((error) => {
        cache.promise = null;
        logSafeError("MongoDB connection failed", error);
        if (process.env.VERCEL) {
          throw error;
        }
        process.exit(1);
        return undefined;
      });
  }

  cache.conn = await cache.promise;
  return cache.conn;
};

export default connectDB;
