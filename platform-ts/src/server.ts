import { app } from "./app";
import { env } from "./config/env";
import { initDatabase } from "./services/db";

async function bootstrap() {
  try {
    await initDatabase();
    console.log("Database initialized and migrated successfully.");
  } catch (err) {
    console.error("Database initialization warning:", err);
  }

  app.listen(env.port, () => {
    console.log(`Platform TypeScript server running on http://localhost:${env.port}`);
  });
}

bootstrap();
