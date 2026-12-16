import dotenv from "dotenv";
import app from "./app.js";
import { connectDB } from "./config/db.js";
import { seedIfEmpty } from "./seed/seedData.js";

dotenv.config();

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    try {
      await connectDB();
      await seedIfEmpty();
    } catch (dbErr) {
      if (process.env.NODE_ENV === "production") {
        throw dbErr;
      }
      console.warn(
        `Primary MongoDB unavailable (${dbErr.message}). Starting in-memory MongoDB for local development...`
      );
      const { MongoMemoryServer } = await import("mongodb-memory-server");
      const memServer = await MongoMemoryServer.create();
      await connectDB(memServer.getUri());
      await seedIfEmpty();
    }

    app.listen(PORT, () => {
      console.log(`Smart Restaurant API listening on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
}

startServer();
