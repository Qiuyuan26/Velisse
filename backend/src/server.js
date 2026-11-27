import "dotenv/config";
import app from "./app.js";
import { initializeDatabase } from "./utils/initializeDatabase.js";

const port = Number(process.env.PORT) || 5000;

if (!process.env.MONGODB_URI || !process.env.JWT_SECRET) {
  console.error("Set MONGODB_URI and JWT_SECRET in backend/.env before starting the server.");
  process.exit(1);
}

try {
  await initializeDatabase();
  app.listen(port, () => console.log(`Vellise API listening on port ${port}`));
} catch (error) {
  console.error("Could not initialize the MongoDB-backed application:", error);
  process.exit(1);
}
