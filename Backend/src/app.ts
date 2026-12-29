import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";

import { env } from "./config/env.js";
import authRoutes from "./routes/auth.routes.js";
import settingsRoutes from "./routes/settings.routes.js";
import receiptRoutes from "./routes/receipt.routes.js";
import {
  notFound,
  errorHandler,
} from "./middleware/error.middleware.js";

const app = express();

app.use(helmet());

app.use(
  cors({
    origin: env.FRONTEND_URL,
    credentials: true,
  })
);

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// HEALTH CHECK
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "SEW Backend is running.",
  });
});

// AUTHENTICATION ROUTES
app.use("/api/auth", authRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/receipts", receiptRoutes);
// 404 HANDLER - MUST BE LAST
app.use(notFound);

// ERROR HANDLER - MUST BE LAST
app.use(errorHandler);

export default app;