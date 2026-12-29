
import app from "./app.js";
import { env } from "./config/env.js";
import prisma from "./config/database.js";

const startServer = async (): Promise<void> => {
  try {
    // Connect to PostgreSQL
    await prisma.$connect();

    console.log("Database connected successfully.");

    // Start Express server
    app.listen(env.PORT, () => {
      console.log(
        `Server running on http://localhost:${env.PORT}`
      );
    });
  } catch (error) {
    console.error("Server startup failed:", error);

    await prisma.$disconnect();

    process.exit(1);
  }
};

startServer();
