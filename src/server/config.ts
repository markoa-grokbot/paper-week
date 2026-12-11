import path from "node:path";
import pkg from "../../package.json";

export const VERSION: string = pkg.version;

export function loadConfig(env: NodeJS.ProcessEnv = process.env) {
  const dataDir = path.resolve(env.DATA_DIR ?? "./data");
  return {
    port: Number(env.PORT ?? 3000),
    host: env.HOST ?? "0.0.0.0",
    dataDir,
    dbFile: path.join(dataDir, "paper-week.db"),
    staticDir: path.resolve(env.STATIC_DIR ?? "./dist/web"),
    seedOnEmpty: (env.SEED_ON_EMPTY ?? "true").toLowerCase() !== "false",
  };
}
