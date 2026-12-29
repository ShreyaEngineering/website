import type {
  Request,
  Response,
  NextFunction,
} from "express";

import prisma from "../config/database.js";

import { env } from "../config/env.js";
import { verifyToken } from "../utils/jwt.js";

export const authenticateAdmin = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const token = req.cookies?.[env.COOKIE_NAME];

    if (!token) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    const decoded = verifyToken(token);

    const session = await prisma.adminSession.findUnique({
      where: {
        id: decoded.sessionId,
      },
      include: {
        admin: true,
      },
    });

    if (
      !session ||
      session.expiresAt <= new Date() ||
      session.adminId !== decoded.adminId ||
      !session.admin.isActive
    ) {
      if (session) {
        await prisma.adminSession.deleteMany({
          where: {
            id: decoded.sessionId,
          },
        });
      }

      res.status(401).json({
        success: false,
        message: "Session expired. Please log in again.",
      });

      return;
    }

    res.locals.admin = {
      id: session.admin.id,
      email: session.admin.email,
      role: session.admin.role,
    };

    res.locals.sessionId = session.id;

    next();
  } catch {
    res.status(401).json({
      success: false,
      message: "Invalid or expired authentication.",
    });
  }
};