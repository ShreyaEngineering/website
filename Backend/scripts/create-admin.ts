import "dotenv/config";

import prisma from "../src/config/database.js";
import { hashPassword } from "../src/utils/password.js";

const createAdmin = async () => {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    throw new Error(
      "ADMIN_EMAIL and ADMIN_PASSWORD are required."
    );
  }

  if (password.length < 8) {
    throw new Error(
      "Admin password must be at least 8 characters."
    );
  }

  const normalizedEmail = email.toLowerCase().trim();

  const existingAdmin = await prisma.admin.findUnique({
    where: {
      email: normalizedEmail,
    },
  });

  if (existingAdmin) {
    console.log("Admin account already exists.");
    return;
  }

  const passwordHash = await hashPassword(password);

  await prisma.admin.create({
    data: {
      email: normalizedEmail,
      passwordHash,
      role: "ADMIN",
      isActive: true,
    },
  });

  console.log("Admin account created successfully.");
};

createAdmin()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });