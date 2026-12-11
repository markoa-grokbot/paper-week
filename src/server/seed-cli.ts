import { loadConfig } from "./config";
import { openDatabase } from "./db";
import { seed } from "./seed";
import { Store } from "./store";

const reset = process.argv.includes("--reset");
const config = loadConfig();
const db = openDatabase(config.dbFile);
const store = new Store(db);

if (reset) {
  db.exec("DELETE FROM weeks;");
  console.log("[paper-week] database cleared");
}
if (!store.isEmpty()) {
  console.log("[paper-week] database already has data — skipping seed (use --reset to start over)");
} else {
  console.log(`[paper-week] seeded ${seed(store).join(", ")} into ${config.dbFile}`);
}
db.close();
