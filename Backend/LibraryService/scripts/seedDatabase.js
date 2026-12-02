import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sql from "mssql/msnodesqlv8.js";
import { hashPassword } from "../../AuthService/src/utils/password.js";
import { createDatabaseConfig } from "../../databaseConfig.js";

const scriptPath = fileURLToPath(new URL("../../../Db/SeedData.sql", import.meta.url));
const demoPassword = process.env.SEED_DEMO_PASSWORD ?? "LexiconDemo123!";

if (demoPassword.length < 8 || demoPassword.length > 128) {
  throw new Error("SEED_DEMO_PASSWORD must be between 8 and 128 characters.");
}

const passwordHash = await hashPassword(demoPassword);
const script = (await readFile(scriptPath, "utf8"))
  .replace("{{DEMO_PASSWORD_HASH}}", passwordHash);
const pool = new sql.ConnectionPool(createDatabaseConfig());
let connected = false;

try {
  await pool.connect();
  connected = true;
  await pool.request().batch(script);
  console.log(
    `Demo data seeded on ${process.env.DB_SERVER ?? "localhost\\SQLEXPRESS"}. ` +
    `Sign in as lexicon_demo with the ${process.env.SEED_DEMO_PASSWORD ? "configured" : "default"} demo password.`,
  );
} catch (error) {
  console.error("Demo data seeding failed:", error);
  process.exitCode = 1;
} finally {
  if (connected) await pool.close();
}
