import express from "express";
import cors from "cors";
import helmet from "helmet";
import inquiryRoutes from "./routes/inquiryRoutes.js";
import projectRoutes from "./routes/projectRoutes.js";
import adminAuthRoutes from "./routes/adminAuthRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import connectDB from "./config/db.js";
import { createApiLimiter } from "./middleware/rateLimiters.js";
import { apiErrorHandler, notFoundHandler } from "./middleware/errorHandling.js";

// ✅ 1. Initialize `app` FIRST
const app = express();

const clientOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";

if (process.env.NODE_ENV === "production" && !process.env.CLIENT_ORIGIN) {
  throw new Error("CLIENT_ORIGIN must be configured in production.");
}

// ✅ 2. Configure app settings AFTER initialization
app.disable("x-powered-by");
app.set("trust proxy", 1);

// 3. Core Security & Parsing Middlewares
app.use(helmet());
app.use(
  cors({
    origin: clientOrigin,
    credentials: true,
  })
);
app.use(express.json({ limit: "10kb" }));

// 4. Global Rate Limiter for API Routes
app.use("/api", createApiLimiter());

app.use("/api", async (req, res, next) => {
  // Skip DB connection during tests or when MONGODB_URI is absent
  if (process.env.NODE_ENV === "test" || !process.env.MONGODB_URI) {
    return next();
  }
  try {
    await connectDB();
    next();
  } catch (error) {
    next(error);
  }
});

// 5. Health Check Route
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "Attelier.dev API is running",
  });
});

// 6. Feature Routes
app.use("/api/inquiries", inquiryRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/admin/auth", adminAuthRoutes);
app.use("/api/admin", adminRoutes);

app.use(notFoundHandler);
app.use(apiErrorHandler);

export default app;
