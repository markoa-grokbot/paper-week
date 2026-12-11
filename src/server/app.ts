import express, { type NextFunction, type Request, type Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { HttpError } from "./errors";
import { assertWeek, Store } from "./store";
import { MAX_NOTE_TEXT, MAX_TEXT } from "../shared/constants";
import type { CarryoverResponse, HealthResponse, SearchResponse } from "../shared/types";

export interface AppOptions {
  store: Store;
  version: string;
  staticDir?: string;
}

const text = z.string().max(MAX_TEXT).transform((s) => s.replace(/[\r\n]+/g, " "));
const entryCreate = z.object({ text: text.default(""), done: z.boolean().optional() });
const entryPatch = z.object({ text: text.optional(), done: z.boolean().optional() });
const metaPatch = z.object({ mood: z.string().nullable().optional(), weather: z.string().nullable().optional() });
const habitBody = z.object({ name: z.string().trim().min(1).max(60) });
const habitDay = z.object({ done: z.boolean() });
const noteBody = z.object({ text: z.string().max(MAX_NOTE_TEXT).default("") });

function parse<T>(schema: z.ZodType<T>, body: unknown): T {
  const r = schema.safeParse(body ?? {});
  if (!r.success) throw new HttpError(400, r.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`).join("; "));
  return r.data;
}

function intParam(value: string | string[] | undefined, name: string): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0) throw new HttpError(400, `Invalid ${name}`);
  return n;
}

export function createApp({ store, version, staticDir }: AppOptions) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "100kb" }));

  app.get("/healthz", (_req, res) => {
    let ok = false;
    try {
      ok = store.ping();
    } catch {
      ok = false;
    }
    const body: HealthResponse = { status: ok ? "ok" : "error", db: ok ? "ok" : "error", version };
    res.status(ok ? 200 : 503).json(body);
  });

  const api = express.Router();
  const week = (req: Request) => assertWeek(String(req.params.isoWeek));

  api.get("/weeks/:isoWeek", (req, res) => {
    res.json(store.getWeek(week(req)));
  });

  api.post("/weeks/:isoWeek/days/:day/entries", (req, res) => {
    const body = parse(entryCreate, req.body);
    res.status(201).json(store.addEntry(week(req), intParam(req.params.day, "day"), body.text, { done: body.done }));
  });
  api.put("/weeks/:isoWeek/days/:day/meta", (req, res) => {
    res.json(store.setDayMeta(week(req), intParam(req.params.day, "day"), parse(metaPatch, req.body)));
  });
  api.patch("/entries/:id", (req, res) => {
    res.json(store.updateEntry(intParam(req.params.id, "id"), parse(entryPatch, req.body)));
  });
  api.delete("/entries/:id", (req, res) => {
    store.deleteEntry(intParam(req.params.id, "id"));
    res.status(204).end();
  });

  api.patch("/priorities/:id", (req, res) => {
    res.json(store.updatePriority(intParam(req.params.id, "id"), parse(entryPatch, req.body)));
  });

  api.post("/weeks/:isoWeek/habits", (req, res) => {
    res.status(201).json(store.addHabit(week(req), parse(habitBody, req.body).name));
  });
  api.patch("/habits/:id", (req, res) => {
    res.json(store.renameHabit(intParam(req.params.id, "id"), parse(habitBody, req.body).name));
  });
  api.delete("/habits/:id", (req, res) => {
    store.deleteHabit(intParam(req.params.id, "id"));
    res.status(204).end();
  });
  api.put("/habits/:id/days/:day", (req, res) => {
    res.json(store.setHabitDay(intParam(req.params.id, "id"), intParam(req.params.day, "day"), parse(habitDay, req.body).done));
  });

  api.post("/weeks/:isoWeek/notes", (req, res) => {
    res.status(201).json(store.addNote(week(req), parse(noteBody, req.body).text));
  });
  api.patch("/notes/:id", (req, res) => {
    res.json(store.updateNote(intParam(req.params.id, "id"), parse(noteBody, req.body).text));
  });
  api.delete("/notes/:id", (req, res) => {
    store.deleteNote(intParam(req.params.id, "id"));
    res.status(204).end();
  });

  api.post("/weeks/:isoWeek/carryover", (req, res) => {
    const iso = week(req);
    const result = store.carryover(iso);
    const body: CarryoverResponse = { ...result, week: store.getWeek(iso) };
    res.json(body);
  });

  api.get("/search", (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q.slice(0, 100) : "";
    const body: SearchResponse = { query: q, results: store.search(q) };
    res.json(body);
  });

  api.use((_req, res) => {
    res.status(404).json({ error: "Not found" });
  });
  app.use("/api", api);

  if (staticDir && fs.existsSync(path.join(staticDir, "index.html"))) {
    const indexHtml = path.join(staticDir, "index.html");
    app.use(
      express.static(staticDir, {
        index: false,
        setHeaders(res, file) {
          if (file.includes(`${path.sep}assets${path.sep}`)) res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        },
      }),
    );
    app.use((req, res, next) => {
      if (req.method !== "GET" && req.method !== "HEAD") return next();
      res.setHeader("Cache-Control", "no-cache");
      res.sendFile(indexHtml);
    });
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    if (err && typeof err === "object" && "type" in err && (err as { type: string }).type === "entity.parse.failed") {
      res.status(400).json({ error: "Malformed JSON body" });
      return;
    }
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  });

  return app;
}
