import { createApp } from "./app.js";
import { pool } from "./database.js";
import { AuthenticationRepository } from "./repositories/authenticationRepository.js";
import { PublishingRepository } from "./repositories/publishingRepository.js";
import { AuthenticationService } from "./services/authenticationService.js";
import { PublishingService } from "./services/publishingService.js";

await pool.connect();
await pool.request().query("SELECT 1;");
const app = createApp(
  new AuthenticationService(new AuthenticationRepository()),
  new PublishingService(new PublishingRepository()),
);
const port = Number(process.env.PORT ?? 5005);
const server = app.listen(port, () => console.log(`Publishing service listening on http://localhost:${port}`));
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => server.close(async () => {
    await pool.close();
    process.exit(0);
  }));
}
