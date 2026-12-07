import { createApp } from "./app.js";
import { pool } from "./database.js";
import { AuthenticationRepository } from "./repositories/authenticationRepository.js";
import { LearningRepository } from "./repositories/learningRepository.js";
import { AuthenticationService } from "./services/authenticationService.js";
import { LearningService } from "./services/learningService.js";

await pool.connect();
await pool.request().query("SELECT 1;");
const app = createApp(
  new AuthenticationService(new AuthenticationRepository()),
  new LearningService(new LearningRepository()),
);
const port = Number(process.env.PORT ?? 5004);
const server = app.listen(port, () => console.log(`Learning service listening on http://localhost:${port}`));
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => server.close(async () => {
    await pool.close();
    process.exit(0);
  }));
}
