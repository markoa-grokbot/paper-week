import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/server/app";
import { openDatabase } from "../src/server/db";
import { seed } from "../src/server/seed";
import { Store } from "../src/server/store";
import { MAX_DAY_ENTRIES } from "../src/shared/constants";
import type { WeekResponse } from "../src/shared/types";

let store: Store;
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  store = new Store(openDatabase(":memory:"));
  app = createApp({ store, version: "test" });
});

const getWeek = async (iso: string): Promise<WeekResponse> => (await request(app).get(`/api/weeks/${iso}`).expect(200)).body;

describe("GET /healthz", () => {
  it("reports ok with version", async () => {
    const res = await request(app).get("/healthz").expect(200);
    expect(res.body).toEqual({ status: "ok", db: "ok", version: "test" });
  });
});

describe("GET /api/weeks/:isoWeek", () => {
  it("initializes a new week", async () => {
    const w = await getWeek("2026-W50");
    expect(w.id).toBe("2026-W50");
    expect(w.startDate).toBe("2026-12-07");
    expect(w.endDate).toBe("2026-12-13");
    expect(w.days).toHaveLength(7);
    expect(w.days[6].weekday).toBe("Sun");
    expect(w.priorities.map((p) => p.position)).toEqual([0, 1, 2]);
    expect(w.habits.length).toBeGreaterThan(0);
    expect(w.habits[0].days).toHaveLength(7);
    expect(w.previousWeek).toEqual({ id: "2026-W49", incomplete: 0, carryable: 0 });
    expect(w.nextWeek).toBe("2026-W51");
    expect(w.quote.text).toBeTruthy();
  });

  it("handles year boundaries", async () => {
    const w = await getWeek("2026-W53");
    expect(w.endDate).toBe("2027-01-03");
    expect(w.nextWeek).toBe("2027-W01");
    expect((await getWeek("2027-W01")).previousWeek.id).toBe("2026-W53");
  });

  it.each(["2027-W53", "2026-W00", "nope", "2026-50"])("rejects invalid week %s", async (iso) => {
    const res = await request(app).get(`/api/weeks/${iso}`).expect(400);
    expect(res.body.error).toMatch(/Invalid ISO week/);
  });

  it("copies habits from the latest earlier week", async () => {
    const w1 = await getWeek("2026-W40");
    for (const h of w1.habits) await request(app).delete(`/api/habits/${h.id}`).expect(204);
    await request(app).post("/api/weeks/2026-W40/habits").send({ name: "Meditate" }).expect(201);
    const w2 = await getWeek("2026-W41");
    expect(w2.habits.map((h) => h.name)).toEqual(["Meditate"]);
    expect(w2.habits[0].days.every((d) => !d)).toBe(true);
  });
});

describe("day entries", () => {
  it("supports create, update, toggle, delete", async () => {
    const created = await request(app).post("/api/weeks/2026-W50/days/2/entries").send({ text: "Buy clay" }).expect(201);
    expect(created.body).toMatchObject({ day: 2, text: "Buy clay", done: false });
    const id = created.body.id;
    await request(app).patch(`/api/entries/${id}`).send({ text: "Buy more clay" }).expect(200);
    const toggled = await request(app).patch(`/api/entries/${id}`).send({ done: true }).expect(200);
    expect(toggled.body).toMatchObject({ text: "Buy more clay", done: true });
    expect((await getWeek("2026-W50")).days[2].entries).toHaveLength(1);
    await request(app).delete(`/api/entries/${id}`).expect(204);
    await request(app).delete(`/api/entries/${id}`).expect(404);
    expect((await getWeek("2026-W50")).days[2].entries).toHaveLength(0);
  });

  it("strips newlines and validates input", async () => {
    const r = await request(app).post("/api/weeks/2026-W50/days/0/entries").send({ text: "a\nb" }).expect(201);
    expect(r.body.text).toBe("a b");
    await request(app).post("/api/weeks/2026-W50/days/7/entries").send({ text: "x" }).expect(400);
    await request(app).post("/api/weeks/2026-W50/days/0/entries").send({ text: "x".repeat(500) }).expect(400);
    await request(app).patch("/api/entries/999").send({ done: true }).expect(404);
    await request(app).patch("/api/entries/abc").send({ done: true }).expect(400);
  });

  it(`caps a day at ${MAX_DAY_ENTRIES} lines`, async () => {
    for (let i = 0; i < MAX_DAY_ENTRIES; i++) {
      await request(app).post("/api/weeks/2026-W50/days/4/entries").send({ text: `line ${i}` }).expect(201);
    }
    await request(app).post("/api/weeks/2026-W50/days/4/entries").send({ text: "one too many" }).expect(422);
  });

  it("stores mood and weather", async () => {
    await request(app).put("/api/weeks/2026-W50/days/5/meta").send({ mood: "great" }).expect(200);
    await request(app).put("/api/weeks/2026-W50/days/5/meta").send({ weather: "rainy" }).expect(200);
    const w = await getWeek("2026-W50");
    expect(w.days[5]).toMatchObject({ mood: "great", weather: "rainy" });
    await request(app).put("/api/weeks/2026-W50/days/5/meta").send({ mood: null }).expect(200);
    expect((await getWeek("2026-W50")).days[5]).toMatchObject({ mood: null, weather: "rainy" });
    await request(app).put("/api/weeks/2026-W50/days/5/meta").send({ mood: "ecstatic" }).expect(400);
  });
});

describe("priorities, habits, notes", () => {
  it("updates priorities", async () => {
    const w = await getWeek("2026-W50");
    const p = w.priorities[1];
    const r = await request(app).patch(`/api/priorities/${p.id}`).send({ text: "Ship it", done: true }).expect(200);
    expect(r.body).toMatchObject({ position: 1, text: "Ship it", done: true });
    await request(app).patch("/api/priorities/9999").send({ text: "x" }).expect(404);
  });

  it("manages habits and daily toggles", async () => {
    const h = (await request(app).post("/api/weeks/2026-W50/habits").send({ name: "Stretch" }).expect(201)).body;
    await request(app).put(`/api/habits/${h.id}/days/0`).send({ done: true }).expect(200);
    const r = await request(app).put(`/api/habits/${h.id}/days/6`).send({ done: true }).expect(200);
    expect(r.body.days).toEqual([true, false, false, false, false, false, true]);
    const off = await request(app).put(`/api/habits/${h.id}/days/0`).send({ done: false }).expect(200);
    expect(off.body.days[0]).toBe(false);
    const renamed = await request(app).patch(`/api/habits/${h.id}`).send({ name: "Stretch 10 min" }).expect(200);
    expect(renamed.body.name).toBe("Stretch 10 min");
    await request(app).post("/api/weeks/2026-W50/habits").send({ name: "  " }).expect(400);
    await request(app).delete(`/api/habits/${h.id}`).expect(204);
    expect((await getWeek("2026-W50")).habits.find((x) => x.id === h.id)).toBeUndefined();
  });

  it("manages notes", async () => {
    const n = (await request(app).post("/api/weeks/2026-W50/notes").send({ text: "Quiet week.\nGood." }).expect(201)).body;
    expect(n.text).toBe("Quiet week.\nGood.");
    await request(app).patch(`/api/notes/${n.id}`).send({ text: "Quiet, good week." }).expect(200);
    expect((await getWeek("2026-W50")).notes.map((x) => x.text)).toEqual(["Quiet, good week."]);
    await request(app).delete(`/api/notes/${n.id}`).expect(204);
    await request(app).patch(`/api/notes/${n.id}`).send({ text: "x" }).expect(404);
  });
});

describe("carryover", () => {
  async function prepPrevious() {
    const prev = await getWeek("2026-W49");
    await request(app).patch(`/api/priorities/${prev.priorities[0].id}`).send({ text: "Hire designer" });
    await request(app).patch(`/api/priorities/${prev.priorities[1].id}`).send({ text: "Done thing", done: true });
    await request(app).post("/api/weeks/2026-W49/days/3/entries").send({ text: "Call landlord" });
    await request(app).post("/api/weeks/2026-W49/days/4/entries").send({ text: "Gym", done: true });
    await request(app).post("/api/weeks/2026-W49/days/4/entries").send({ text: "   " });
  }

  it("reports incomplete items from the previous week", async () => {
    await prepPrevious();
    const w = await getWeek("2026-W50");
    expect(w.previousWeek).toEqual({ id: "2026-W49", incomplete: 2, carryable: 2 });
  });

  it("carries unchecked items once (idempotent)", async () => {
    await prepPrevious();
    const first = await request(app).post("/api/weeks/2026-W50/carryover").expect(200);
    expect(first.body.carried).toBe(2);
    const w = first.body.week as WeekResponse;
    expect(w.priorities[0]).toMatchObject({ text: "Hire designer", done: false, carriedFrom: expect.stringMatching(/^priority:/) });
    expect(w.days[0].entries.map((e) => e.text)).toEqual(["Call landlord"]);
    expect(w.previousWeek.carryable).toBe(0);
    expect(w.previousWeek.incomplete).toBe(2);

    const second = await request(app).post("/api/weeks/2026-W50/carryover").expect(200);
    expect(second.body.carried).toBe(0);
    const again = second.body.week as WeekResponse;
    expect(again.days.flatMap((d) => d.entries)).toHaveLength(1);
    expect(again.priorities.filter((p) => p.text === "Hire designer")).toHaveLength(1);

    // still idempotent after the carried copy is deleted
    await request(app).delete(`/api/entries/${again.days[0].entries[0].id}`).expect(204);
    expect((await request(app).post("/api/weeks/2026-W50/carryover")).body.carried).toBe(0);
  });

  it("carries new items added to the previous week later", async () => {
    await prepPrevious();
    await request(app).post("/api/weeks/2026-W50/carryover").expect(200);
    await request(app).post("/api/weeks/2026-W49/days/6/entries").send({ text: "Water plants" });
    expect((await getWeek("2026-W50")).previousWeek.carryable).toBe(1);
    expect((await request(app).post("/api/weeks/2026-W50/carryover")).body.carried).toBe(1);
  });

  it("overflows priorities into Monday when slots are full, and spills past full days", async () => {
    const prev = await getWeek("2026-W49");
    for (const p of prev.priorities) await request(app).patch(`/api/priorities/${p.id}`).send({ text: `P${p.position}` });
    const cur = await getWeek("2026-W50");
    await request(app).patch(`/api/priorities/${cur.priorities[0].id}`).send({ text: "Already set" });
    await request(app).patch(`/api/priorities/${cur.priorities[2].id}`).send({ text: "Also set" });
    for (let i = 0; i < MAX_DAY_ENTRIES; i++) await request(app).post("/api/weeks/2026-W50/days/0/entries").send({ text: `m${i}` });
    const res = await request(app).post("/api/weeks/2026-W50/carryover").expect(200);
    const w = res.body.week as WeekResponse;
    expect(res.body.carried).toBe(3);
    expect(w.priorities.map((p) => p.text)).toEqual(["Already set", "P0", "Also set"]);
    expect(w.days[1].entries.map((e) => e.text)).toEqual(["P1", "P2"]);
  });

  it("works across a year boundary", async () => {
    await request(app).post("/api/weeks/2026-W53/days/4/entries").send({ text: "New year plans" });
    const res = await request(app).post("/api/weeks/2027-W01/carryover").expect(200);
    expect(res.body.carried).toBe(1);
    expect(res.body.week.days[0].entries[0].text).toBe("New year plans");
  });
});

describe("search", () => {
  beforeEach(async () => {
    await request(app).post("/api/weeks/2026-W48/days/1/entries").send({ text: "Ceramics class" });
    await request(app).post("/api/weeks/2026-W50/notes").send({ text: "The CERAMICS studio is cold" });
    const w = await getWeek("2026-W49");
    await request(app).patch(`/api/priorities/${w.priorities[0].id}`).send({ text: "Glaze ceramics" });
    await request(app).post("/api/weeks/2026-W49/days/2/entries").send({ text: "100% done_ish" });
  });

  it("finds matches across entries, priorities and notes, newest week first", async () => {
    const res = await request(app).get("/api/search").query({ q: "ceramics" }).expect(200);
    expect(res.body.results.map((r: { week: string; kind: string }) => `${r.week}:${r.kind}`)).toEqual([
      "2026-W50:note", "2026-W49:priority", "2026-W48:entry",
    ]);
    const entry = res.body.results[2];
    expect(entry).toMatchObject({ day: 1, date: "2026-11-24", text: "Ceramics class" });
  });

  it("treats LIKE wildcards literally", async () => {
    expect((await request(app).get("/api/search").query({ q: "%" })).body.results).toHaveLength(1);
    expect((await request(app).get("/api/search").query({ q: "s_c" })).body.results).toHaveLength(0);
  });

  it("returns nothing for empty queries", async () => {
    expect((await request(app).get("/api/search").query({ q: "  " })).body.results).toEqual([]);
    expect((await request(app).get("/api/search")).body.results).toEqual([]);
  });
});

describe("seed", () => {
  it("creates three lively weeks with something to carry over", async () => {
    const weeks = seed(store, new Date(2026, 11, 12, 10));
    expect(weeks).toEqual(["2026-W48", "2026-W49", "2026-W50"]);
    const w = await getWeek("2026-W50");
    expect(w.days.flatMap((d) => d.entries).length).toBeGreaterThan(5);
    expect(w.habits).toHaveLength(4);
    expect(w.previousWeek.carryable).toBeGreaterThan(0);
    expect(store.isEmpty()).toBe(false);
  });
});

describe("misc", () => {
  it("returns JSON 404 for unknown API routes and 400 for bad JSON", async () => {
    await request(app).get("/api/nope").expect(404);
    await request(app).post("/api/weeks/2026-W50/notes").set("Content-Type", "application/json").send("{bad").expect(400);
  });
});
