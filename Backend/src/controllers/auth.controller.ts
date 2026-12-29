
import type { Request, Response } from "express";
import { z } from "zod";

import { env } from "../config/env.js";

import {
  loginAdmin,
  logoutAdmin,
  getAdmin,
  forgotPassword,
  resetPassword,
  changePassword,
} from "../services/auth.service.js";

// -----------------------------
// REQUEST VALIDATION
// -----------------------------

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const forgotSchema = z.object({
  email: z.string().email(),
});

const resetSchema = z.object({
  token: z.string().min(32),
  newPassword: z.string().min(8).refine(
    (password) => Buffer.byteLength(password, "utf8") <= 72,
    "Password must not exceed 72 bytes."
  ),
});

const changeSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).refine(
    (password) => Buffer.byteLength(password, "utf8") <= 72,
    "Password must not exceed 72 bytes."
  ),
}).refine(
  (data) => data.currentPassword !== data.newPassword,
  {
    message: "New password must be different from current password.",
    path: ["newPassword"],
  }
);

// -----------------------------
// COOKIE CONFIGURATION
// -----------------------------

const cookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

const setAuthCookie = (res: Response, token: string) => {
  res.cookie(env.COOKIE_NAME, token, {
    ...cookieOptions,
    maxAge: 24 * 60 * 60 * 1000,
  });
};

const clearAuthCookie = (res: Response) => {
  res.clearCookie(env.COOKIE_NAME, cookieOptions);
};

// -----------------------------
// LOGIN
// POST /api/auth/login
// -----------------------------

export const login = async (req: Request, res: Response) => {
  const validation = loginSchema.safeParse(req.body);

  if (!validation.success) {
    res.status(400).json({
      success: false,
      message: "Valid email and password are required.",
    });
    return;
  }

  try {
    const { email, password } = validation.data;

    const result = await loginAdmin(email, password);

    setAuthCookie(res, result.token);

    res.status(200).json({
      success: true,
      message: "Login successful.",
      admin: result.admin,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "INVALID_CREDENTIALS"
    ) {
      res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
      return;
    }

    throw error;
  }
};

// -----------------------------
// CURRENT ADMIN
// GET /api/auth/me
// -----------------------------

export const me = async (_req: Request, res: Response) => {
  const admin = await getAdmin(res.locals.admin.id);

  res.status(200).json({
    success: true,
    authenticated: true,
    admin,
  });
};

// -----------------------------
// LOGOUT
// POST /api/auth/logout
// -----------------------------

export const logout = async (_req: Request, res: Response) => {
  await logoutAdmin(res.locals.sessionId);

  clearAuthCookie(res);

  res.status(200).json({
    success: true,
    message: "Logged out successfully.",
  });
};

// -----------------------------
// FORGOT PASSWORD
// POST /api/auth/forgot-password
// -----------------------------

export const forgot = async (req: Request, res: Response) => {
  const validation = forgotSchema.safeParse(req.body);

  if (!validation.success) {
    res.status(400).json({
      success: false,
      message: "A valid email address is required.",
    });
    return;
  }

  await forgotPassword(validation.data.email);

  res.status(200).json({
    success: true,
    message:
      "If an account exists with this email, a password reset link has been sent.",
  });
};

// -----------------------------
// RESET PASSWORD
// POST /api/auth/reset-password
// -----------------------------

export const reset = async (req: Request, res: Response) => {
  const validation = resetSchema.safeParse(req.body);

  if (!validation.success) {
    res.status(400).json({
      success: false,
      message:
        "Invalid reset information. Password must be at least 8 characters and no more than 72 bytes.",
    });
    return;
  }

  try {
    await resetPassword(
      validation.data.token,
      validation.data.newPassword
    );

    clearAuthCookie(res);

    res.status(200).json({
      success: true,
      message: "Password reset successful. Please log in again.",
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "INVALID_OR_EXPIRED_TOKEN"
    ) {
      res.status(400).json({
        success: false,
        message: "Invalid or expired reset link.",
      });
      return;
    }

    throw error;
  }
};

// -----------------------------
// CHANGE PASSWORD
// POST /api/auth/change-password
// -----------------------------

export const change = async (req: Request, res: Response) => {
  const validation = changeSchema.safeParse(req.body);

  if (!validation.success) {
    res.status(400).json({
      success: false,
      message:
        validation.error.issues[0]?.message ||
        "Invalid password information.",
    });
    return;
  }

  try {
    await changePassword(
      res.locals.admin.id,
      validation.data.currentPassword,
      validation.data.newPassword
    );

    // All sessions are invalidated by the service.
    // Clear the current browser's authentication cookie.
    clearAuthCookie(res);

    res.status(200).json({
      success: true,
      message: "Password changed successfully. Please log in again.",
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "INCORRECT_CURRENT_PASSWORD") {
        res.status(400).json({
          success: false,
          message: "Current password is incorrect.",
        });
        return;
      }

      if (error.message === "SAME_PASSWORD") {
        res.status(400).json({
          success: false,
          message:
            "New password must be different from current password.",
        });
        return;
      }

      if (error.message === "ADMIN_NOT_FOUND") {
        res.status(404).json({
          success: false,
          message: "Admin account not found or inactive.",
        });
        return;
      }
    }

    throw error;
  }
};
