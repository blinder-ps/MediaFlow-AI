import { createApp } from "./app";
import { env } from "./env";
import { startAiWorker } from "./services/aiWorker";

const app = createApp();

// Start the AI worker loop on the server process.
const stop = startAiWorker();

const server = app.listen(env.PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`API listening on http://localhost:${env.PORT}`);
});

process.on("SIGINT", () => {
  stop();
  server.close(() => process.exit(0));
});


