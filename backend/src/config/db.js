import mongoose from "mongoose";

/**
 * Connect to MongoDB using the configured connection string.
 */
export async function connectDB(uri = process.env.MONGODB_URI) {
  const connectionUri = uri || "mongodb://127.0.0.1:27017/smart_restaurant";

  mongoose.set("strictQuery", true);

  const conn = await mongoose.connect(connectionUri, {
    serverSelectionTimeoutMS: 3000,
  });
  console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  return conn;
}
