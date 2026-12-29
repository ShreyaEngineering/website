import dotenv from "dotenv";

dotenv.config();

const requiredVariables = [
  "DATABASE_URL",
  "JWT_SECRET",
  "FRONTEND_URL",
];

for (const variable of requiredVariables) {
  if (!process.env[variable]) {
    throw new Error(`Missing environment variable: ${variable}`);
  }
}

if (process.env.JWT_SECRET!.length < 32) {
  throw new Error("JWT_SECRET must contain at least 32 characters.");
}

export const env = {
  PORT: Number(process.env.PORT || 5000),
  NODE_ENV: process.env.NODE_ENV || "development",
  FRONTEND_URL: process.env.FRONTEND_URL!,
  JWT_SECRET: process.env.JWT_SECRET!,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "1d",
  COOKIE_NAME: process.env.COOKIE_NAME || "admin_token",
  PASSWORD_RESET_URL: process.env.PASSWORD_RESET_URL!,
};