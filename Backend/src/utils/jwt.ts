import jwt from "jsonwebtoken";
import { randomUUID } from "crypto";
import { env } from "../config/env.js";

export interface JwtPayload {
  adminId: string;
  sessionId: string;
  role: string;
}

export const generateToken = (
  payload: JwtPayload
): string => {
  return jwt.sign(
    {
      adminId: payload.adminId,
      role: payload.role,
    },
    env.JWT_SECRET,
    {
      expiresIn: "1d",
      jwtid: payload.sessionId,
    }
  );
};

export const verifyToken = (
  token: string
): JwtPayload => {
  const decoded = jwt.verify(
    token,
    env.JWT_SECRET
  ) as jwt.JwtPayload;

  if (
    typeof decoded.adminId !== "string" ||
    typeof decoded.role !== "string" ||
    typeof decoded.jti !== "string"
  ) {
    throw new Error("Invalid token payload");
  }

  return {
    adminId: decoded.adminId,
    role: decoded.role,
    sessionId: decoded.jti,
  };
};

export const generateSessionId = (): string => {
  return randomUUID();
};