import express from "express";
import cors from "cors";
import helmet from "helmet";
import inquiryRoutes from "./routes/inquiryRoutes.js";
import projectRoutes from "./routes/projectRoutes.js";
import adminAuthRoutes from "./routes/adminAuthRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import { createApiLimiter } from "./middleware/rateLimiters.js";
import { apiErrorHandler, notFoundHandler } from "./middleware/errorHandling.js";
import { getAllowedOrigins, isAllowedOrigin } from "./config/origins.js";
import connectDB from "./config/db.js";

const app = express();
const allowedOrigins = getAllowedOrigins();

app.disable("x-powered-by");
// Trust the single reverse-proxy hop (e.g., Vercel) so client IPs and rate limits work accurately.
app.set("trust proxy", 1);

// 1. Core Security & Parsing Middlewares
app.use(helmet());
app.use(
  cors({
    origin(requestOrigin, callback) {
      if (!requestOrigin || isAllowedOrigin(requestOrigin, allowedOrigins)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: "10kb" }));

// 2. Global Rate Limiter for API Routes
app.use("/api", createApiLimiter());

// 3. Ensure MongoDB is connected in serverless / lazy-start environments
app.use("/api", async (_req, _res, next) => {
  if (process.env.NODE_ENV === "test" || process.env.NODE_TEST_CONTEXT || !process.env.MONGODB_URI) {
    return next();
  }
  try {
    await connectDB();
    return next();
  } catch (error) {
    return next(error);
  }
});

// 4. Health Check Route
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "Attelier.dev API is running",
  });
});

// 5. Feature Routes
app.use("/api/inquiries", inquiryRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/admin/auth", adminAuthRoutes);
app.use("/api/admin", adminRoutes);

app.use(notFoundHandler);
app.use(apiErrorHandler);

export default app;
