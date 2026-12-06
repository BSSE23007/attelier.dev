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
      .connect(process.env.MONGODB_URI)
      .then((mongooseInstance) => {
        if (process.env.NODE_ENV !== "test") {
          console.log("MongoDB connected.");
        }
        return mongooseInstance;
      })
      .catch((error) => {
        cache.promise = null;
        logSafeError("MongoDB connection failed", error);
        if (process.env.NODE_ENV === "test" || !process.env.VERCEL) {
          process.exit(1);
        }
        throw error;
      });
  }

  try {
    cache.conn = await cache.promise;
    return cache.conn;
  } catch (error) {
    if (process.env.NODE_ENV === "test" || !process.env.VERCEL) {
      return undefined;
    }
    throw error;
  }
};

export default connectDB;
