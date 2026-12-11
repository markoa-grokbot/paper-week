import { createApp } from "./app";
import { loadConfig, VERSION } from "./config";
import { openDatabase } from "./db";
import { seed } from "./seed";
import { Store } from "./store";

const config = loadConfig();
const db = openDatabase(config.dbFile);
const store = new Store(db);

if (config.seedOnEmpty && store.isEmpty()) {
  const weeks = seed(store);
  console.log(`[paper-week] empty database — seeded ${weeks.join(", ")}`);
}

const app = createApp({ store, version: VERSION, staticDir: config.staticDir });
const server = app.listen(config.port, config.host, () => {
  console.log(`[paper-week] v${VERSION} listening on http://${config.host}:${config.port} (db: ${config.dbFile})`);
});

function shutdown(signal: string) {
  console.log(`[paper-week] ${signal} received, shutting down`);
  server.close(() => {
    db.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
