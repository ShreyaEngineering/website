
import { randomBytes, createHash } from "crypto";

import prisma from "../config/database.js";
import { env } from "../config/env.js";

import {
  hashPassword,
  comparePassword,
} from "../utils/password.js";

import {
  generateToken,
  generateSessionId,
} from "../utils/jwt.js";

import {
  sendPasswordResetEmail,
} from "./email.service.js";

const SESSION_DURATION = 24 * 60 * 60 * 1000;
const RESET_DURATION = 15 * 60 * 1000;

const hashToken = (token: string): string =>
  createHash("sha256").update(token).digest("hex");

// -----------------------------
// ADMIN LOGIN
// -----------------------------

export const loginAdmin = async (
  email: string,
  password: string
) => {
  const admin = await prisma.admin.findUnique({
    where: {
      email: email.toLowerCase().trim(),
    },
  });

  if (!admin || !admin.isActive) {
    throw new Error("INVALID_CREDENTIALS");
  }

  const validPassword = await comparePassword(
    password,
    admin.passwordHash
  );

  if (!validPassword) {
    throw new Error("INVALID_CREDENTIALS");
  }

  const sessionId = generateSessionId();
  const expiresAt = new Date(Date.now() + SESSION_DURATION);

  await prisma.adminSession.create({
    data: {
      id: sessionId,
      adminId: admin.id,
      expiresAt,
    },
  });

  const token = generateToken({
    adminId: admin.id,
    sessionId,
    role: admin.role,
  });

  return {
    token,
    admin: {
      id: admin.id,
      email: admin.email,
      role: admin.role,
    },
    expiresAt,
  };
};

// -----------------------------
// GET ADMIN
// -----------------------------

export const getAdmin = async (adminId: string) => {
  const admin = await prisma.admin.findUnique({
    where: {
      id: adminId,
    },
    select: {
      id: true,
      email: true,
      role: true,
      isActive: true,
    },
  });

  if (!admin || !admin.isActive) {
    throw new Error("ADMIN_NOT_FOUND");
  }

  return admin;
};

// -----------------------------
// LOGOUT
// -----------------------------

export const logoutAdmin = async (sessionId: string) => {
  await prisma.adminSession.deleteMany({
    where: {
      id: sessionId,
    },
  });
};

// -----------------------------
// FORGOT PASSWORD
// -----------------------------

export const forgotPassword = async (email: string) => {
  const admin = await prisma.admin.findUnique({
    where: {
      email: email.toLowerCase().trim(),
    },
  });

  // Do not reveal whether the account exists.
  if (!admin || !admin.isActive) {
    return;
  }

  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);

  const expiresAt = new Date(Date.now() + RESET_DURATION);

  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({
      where: {
        adminId: admin.id,
      },
    }),

    prisma.passwordResetToken.create({
      data: {
        adminId: admin.id,
        tokenHash,
        expiresAt,
      },
    }),
  ]);

  const resetLink =
    `${env.PASSWORD_RESET_URL}?token=${rawToken}`;

  try {
    await sendPasswordResetEmail(admin.email, resetLink);
  } catch (error) {
    await prisma.passwordResetToken.deleteMany({
      where: {
        tokenHash,
      },
    });

    throw error;
  }
};

// -----------------------------
// RESET PASSWORD
// -----------------------------

export const resetPassword = async (
  token: string,
  newPassword: string
) => {
  const tokenHash = hashToken(token);

  const resetRecord = await prisma.passwordResetToken.findUnique({
    where: {
      tokenHash,
    },
  });

  if (
    !resetRecord ||
    resetRecord.usedAt ||
    resetRecord.expiresAt < new Date()
  ) {
    throw new Error("INVALID_OR_EXPIRED_TOKEN");
  }

  const newPasswordHash = await hashPassword(newPassword);

  await prisma.$transaction(async (tx) => {
    const result = await tx.passwordResetToken.updateMany({
      where: {
        id: resetRecord.id,
        usedAt: null,
        expiresAt: {
          gt: new Date(),
        },
      },
      data: {
        usedAt: new Date(),
      },
    });

    if (result.count !== 1) {
      throw new Error("INVALID_OR_EXPIRED_TOKEN");
    }

    await tx.admin.update({
      where: {
        id: resetRecord.adminId,
      },
      data: {
        passwordHash: newPasswordHash,
      },
    });

    await tx.adminSession.deleteMany({
      where: {
        adminId: resetRecord.adminId,
      },
    });

    await tx.passwordResetToken.deleteMany({
      where: {
        adminId: resetRecord.adminId,
      },
    });
  });
};

// -----------------------------
// CHANGE PASSWORD
// -----------------------------

export const changePassword = async (
  adminId: string,
  currentPassword: string,
  newPassword: string
) => {
  // Find the admin account.
  const admin = await prisma.admin.findUnique({
    where: {
      id: adminId,
    },
  });

  if (!admin || !admin.isActive) {
    throw new Error("ADMIN_NOT_FOUND");
  }

  // Verify the current password.
  const validPassword = await comparePassword(
    currentPassword,
    admin.passwordHash
  );

  if (!validPassword) {
    throw new Error("INCORRECT_CURRENT_PASSWORD");
  }

  // Prevent reusing the current password.
  if (currentPassword === newPassword) {
    throw new Error("SAME_PASSWORD");
  }

  // Hash the new password.
  const newPasswordHash = await hashPassword(newPassword);

  // Update password and invalidate all sessions and reset tokens.
  await prisma.$transaction(async (tx) => {
    await tx.admin.update({
      where: {
        id: adminId,
      },
      data: {
        passwordHash: newPasswordHash,
      },
    });

    await tx.adminSession.deleteMany({
      where: {
        adminId,
      },
    });

    await tx.passwordResetToken.deleteMany({
      where: {
        adminId,
      },
    });
  });
};
