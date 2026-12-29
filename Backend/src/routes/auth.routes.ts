
import { Router } from "express";
import { rateLimit } from "express-rate-limit";

import {
  login,
  logout,
  me,
  forgot,
  reset,
  change,
} from "../controllers/auth.controller.js";

import {
  authenticateAdmin,
} from "../middleware/auth.middleware.js";

const router = Router();

// -----------------------------
// RATE LIMITERS
// -----------------------------

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: {
    success: false,
    message: "Too many login attempts. Try again later.",
  },
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

const passwordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: {
    success: false,
    message: "Too many password requests. Try again later.",
  },
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

const changePasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: {
    success: false,
    message: "Too many password change attempts. Try again later.",
  },
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

// -----------------------------
// PUBLIC ROUTES
// -----------------------------

router.post("/login", loginLimiter, login);

router.post("/forgot-password", passwordLimiter, forgot);

router.post("/reset-password", passwordLimiter, reset);

// -----------------------------
// PROTECTED ROUTES
// -----------------------------

router.get("/me", authenticateAdmin, me);

router.post("/logout", authenticateAdmin, logout);

router.post(
  "/change-password",
  authenticateAdmin,
  changePasswordLimiter,
  change
);

export default router;
