import type { DatabaseSync } from "node:sqlite";
import { transaction } from "./db";
import { HttpError, notFound } from "./errors";
import { addWeeks, parseIsoWeek, weekDates, WEEKDAYS_SHORT } from "../shared/isoWeek";
import {
  DEFAULT_HABITS, MAX_DAY_ENTRIES, MAX_HABITS, MAX_NOTES, MOODS, PRIORITY_SLOTS, WEATHERS,
} from "../shared/constants";
import { quoteForWeek } from "../shared/quotes";
import type {
  Day, DayEntry, Habit, Note, Priority, SearchResult, WeekResponse,
} from "../shared/types";

type Row = Record<string, any>;

const toEntry = (r: Row): DayEntry => ({
  id: Number(r.id), day: Number(r.day), text: String(r.text), done: !!r.done,
  position: Number(r.position), carriedFrom: r.carried_from ?? null,
});
const toPriority = (r: Row): Priority => ({
  id: Number(r.id), position: Number(r.position), text: String(r.text), done: !!r.done,
  carriedFrom: r.carried_from ?? null,
});
const toNote = (r: Row): Note => ({
  id: Number(r.id), text: String(r.text), position: Number(r.position), updatedAt: String(r.updated_at),
});

export function assertWeek(iso: string): string {
  if (!parseIsoWeek(iso)) throw new HttpError(400, `Invalid ISO week "${iso}" (expected e.g. 2026-W50)`);
  return iso;
}

function assertDay(day: number): number {
  if (!Number.isInteger(day) || day < 0 || day > 6) throw new HttpError(400, "day must be 0 (Mon) … 6 (Sun)");
  return day;
}

export class Store {
  constructor(private db: DatabaseSync) {}

  ping(): boolean {
    return this.db.prepare("SELECT 1 AS ok").get()?.ok === 1;
  }

  isEmpty(): boolean {
    return Number(this.db.prepare("SELECT COUNT(*) AS n FROM weeks").get()?.n) === 0;
  }

  weekExists(iso: string): boolean {
    return !!this.db.prepare("SELECT 1 FROM weeks WHERE id = ?").get(iso);
  }

  /** Creates the week (priority slots + habits copied from the latest earlier week) if new. */
  ensureWeek(iso: string): void {
    assertWeek(iso);
    if (this.weekExists(iso)) return;
    transaction(this.db, () => {
      this.db.prepare("INSERT OR IGNORE INTO weeks (id) VALUES (?)").run(iso);
      const insP = this.db.prepare("INSERT OR IGNORE INTO priorities (week_id, position) VALUES (?, ?)");
      for (let i = 0; i < PRIORITY_SLOTS; i++) insP.run(iso, i);
      const source = this.db
        .prepare(
          `SELECT week_id FROM habits WHERE week_id < ? GROUP BY week_id ORDER BY week_id DESC LIMIT 1`,
        )
        .get(iso);
      const fallback = source
        ? undefined
        : this.db
            .prepare("SELECT week_id FROM habits WHERE week_id > ? GROUP BY week_id ORDER BY week_id ASC LIMIT 1")
            .get(iso);
      const from = (source ?? fallback)?.week_id as string | undefined;
      const names: string[] = from
        ? this.db
            .prepare("SELECT name FROM habits WHERE week_id = ? ORDER BY position, id")
            .all(from)
            .map((r) => String(r.name))
        : DEFAULT_HABITS;
      const insH = this.db.prepare("INSERT INTO habits (week_id, name, position) VALUES (?, ?, ?)");
      names.forEach((name, i) => insH.run(iso, name, i));
    });
  }


  getWeek(iso: string): WeekResponse {
    this.ensureWeek(iso);
    const { year, week } = parseIsoWeek(iso)!;
    const dates = weekDates(iso);
    const entries = this.db
      .prepare("SELECT * FROM entries WHERE week_id = ? ORDER BY day, position, id")
      .all(iso)
      .map(toEntry);
    const meta = new Map<number, Row>(
      this.db.prepare("SELECT * FROM day_meta WHERE week_id = ?").all(iso).map((r) => [Number(r.day), r]),
    );
    const days: Day[] = dates.map((date, index) => ({
      index,
      date,
      weekday: WEEKDAYS_SHORT[index],
      mood: (meta.get(index)?.mood as string) ?? null,
      weather: (meta.get(index)?.weather as string) ?? null,
      entries: entries.filter((e) => e.day === index),
    }));
    const priorities = this.db
      .prepare("SELECT * FROM priorities WHERE week_id = ? ORDER BY position")
      .all(iso)
      .map(toPriority);
    const habitRows = this.db.prepare("SELECT * FROM habits WHERE week_id = ? ORDER BY position, id").all(iso);
    const logs = this.db
      .prepare(
        "SELECT l.habit_id, l.day FROM habit_logs l JOIN habits h ON h.id = l.habit_id WHERE h.week_id = ?",
      )
      .all(iso);
    const habits: Habit[] = habitRows.map((h) => {
      const daysDone = Array.from({ length: 7 }, () => false);
      for (const l of logs) if (Number(l.habit_id) === Number(h.id)) daysDone[Number(l.day)] = true;
      return { id: Number(h.id), name: String(h.name), position: Number(h.position), days: daysDone };
    });
    const notes = this.db
      .prepare("SELECT * FROM notes WHERE week_id = ? ORDER BY position, id")
      .all(iso)
      .map(toNote);
    const prev = addWeeks(iso, -1);
    const incomplete = this.incompleteItems(prev);
    const carried = new Set(
      this.db.prepare("SELECT source FROM carryovers WHERE week_id = ?").all(iso).map((r) => String(r.source)),
    );
    return {
      id: iso,
      year,
      week,
      startDate: dates[0],
      endDate: dates[6],
      days,
      priorities,
      habits,
      notes,
      quote: quoteForWeek(week),
      previousWeek: {
        id: prev,
        incomplete: incomplete.length,
        carryable: incomplete.filter((i) => !carried.has(i.source)).length,
      },
      nextWeek: addWeeks(iso, 1),
    };
  }

  private incompleteItems(iso: string): { source: string; text: string; kind: "entry" | "priority" }[] {
    const pr = this.db
      .prepare("SELECT id, text FROM priorities WHERE week_id = ? AND done = 0 AND trim(text) <> '' ORDER BY position")
      .all(iso)
      .map((r) => ({ source: `priority:${r.id}`, text: String(r.text), kind: "priority" as const }));
    const en = this.db
      .prepare(
        "SELECT id, text FROM entries WHERE week_id = ? AND done = 0 AND trim(text) <> '' ORDER BY day, position, id",
      )
      .all(iso)
      .map((r) => ({ source: `entry:${r.id}`, text: String(r.text), kind: "entry" as const }));
    return [...pr, ...en];
  }

  // ---------- day entries ----------
  addEntry(iso: string, day: number, text: string, opts: { done?: boolean; carriedFrom?: string } = {}): DayEntry {
    this.ensureWeek(iso);
    assertDay(day);
    const count = Number(
      this.db.prepare("SELECT COUNT(*) AS n FROM entries WHERE week_id = ? AND day = ?").get(iso, day)?.n,
    );
    if (count >= MAX_DAY_ENTRIES) {
      throw new HttpError(422, `A day holds at most ${MAX_DAY_ENTRIES} lines — that's the charm of the Weeks layout`);
    }
    const pos = Number(
      this.db.prepare("SELECT COALESCE(MAX(position), -1) + 1 AS p FROM entries WHERE week_id = ? AND day = ?").get(iso, day)?.p,
    );
    const res = this.db
      .prepare("INSERT INTO entries (week_id, day, text, done, position, carried_from) VALUES (?, ?, ?, ?, ?, ?)")
      .run(iso, day, text, opts.done ? 1 : 0, pos, opts.carriedFrom ?? null);
    return toEntry(this.db.prepare("SELECT * FROM entries WHERE id = ?").get(Number(res.lastInsertRowid))!);
  }

  updateEntry(id: number, patch: { text?: string; done?: boolean }): DayEntry {
    const row = this.db.prepare("SELECT * FROM entries WHERE id = ?").get(id);
    if (!row) throw notFound("Entry");
    this.db
      .prepare("UPDATE entries SET text = ?, done = ?, updated_at = datetime('now') WHERE id = ?")
      .run(patch.text ?? String(row.text), patch.done === undefined ? Number(row.done) : patch.done ? 1 : 0, id);
    return toEntry(this.db.prepare("SELECT * FROM entries WHERE id = ?").get(id)!);
  }

  deleteEntry(id: number): void {
    if (this.db.prepare("DELETE FROM entries WHERE id = ?").run(id).changes === 0) throw notFound("Entry");
  }

  setDayMeta(iso: string, day: number, patch: { mood?: string | null; weather?: string | null }) {
    this.ensureWeek(iso);
    assertDay(day);
    if (patch.mood != null && !MOODS.some((m) => m.value === patch.mood)) throw new HttpError(400, "Unknown mood");
    if (patch.weather != null && !WEATHERS.some((w) => w.value === patch.weather)) {
      throw new HttpError(400, "Unknown weather");
    }
    const cur = this.db.prepare("SELECT * FROM day_meta WHERE week_id = ? AND day = ?").get(iso, day);
    const mood = patch.mood === undefined ? ((cur?.mood as string) ?? null) : patch.mood;
    const weather = patch.weather === undefined ? ((cur?.weather as string) ?? null) : patch.weather;
    this.db
      .prepare(
        `INSERT INTO day_meta (week_id, day, mood, weather) VALUES (?, ?, ?, ?)
         ON CONFLICT (week_id, day) DO UPDATE SET mood = excluded.mood, weather = excluded.weather`,
      )
      .run(iso, day, mood, weather);
    return { day, mood, weather };
  }

  // ---------- priorities ----------
  updatePriority(id: number, patch: { text?: string; done?: boolean }): Priority {
    const row = this.db.prepare("SELECT * FROM priorities WHERE id = ?").get(id);
    if (!row) throw notFound("Priority");
    this.db
      .prepare("UPDATE priorities SET text = ?, done = ?, updated_at = datetime('now') WHERE id = ?")
      .run(patch.text ?? String(row.text), patch.done === undefined ? Number(row.done) : patch.done ? 1 : 0, id);
    return toPriority(this.db.prepare("SELECT * FROM priorities WHERE id = ?").get(id)!);
  }

  // ---------- habits ----------
  addHabit(iso: string, name: string): Habit {
    this.ensureWeek(iso);
    const count = Number(this.db.prepare("SELECT COUNT(*) AS n FROM habits WHERE week_id = ?").get(iso)?.n);
    if (count >= MAX_HABITS) throw new HttpError(422, `At most ${MAX_HABITS} habits per week`);
    const pos = Number(
      this.db.prepare("SELECT COALESCE(MAX(position), -1) + 1 AS p FROM habits WHERE week_id = ?").get(iso)?.p,
    );
    const res = this.db.prepare("INSERT INTO habits (week_id, name, position) VALUES (?, ?, ?)").run(iso, name, pos);
    return { id: Number(res.lastInsertRowid), name, position: pos, days: Array(7).fill(false) };
  }

  renameHabit(id: number, name: string): Habit {
    if (this.db.prepare("UPDATE habits SET name = ? WHERE id = ?").run(name, id).changes === 0) throw notFound("Habit");
    return this.getHabit(id);
  }

  deleteHabit(id: number): void {
    if (this.db.prepare("DELETE FROM habits WHERE id = ?").run(id).changes === 0) throw notFound("Habit");
  }

  setHabitDay(id: number, day: number, done: boolean): Habit {
    assertDay(day);
    if (!this.db.prepare("SELECT 1 FROM habits WHERE id = ?").get(id)) throw notFound("Habit");
    if (done) this.db.prepare("INSERT OR IGNORE INTO habit_logs (habit_id, day) VALUES (?, ?)").run(id, day);
    else this.db.prepare("DELETE FROM habit_logs WHERE habit_id = ? AND day = ?").run(id, day);
    return this.getHabit(id);
  }

  private getHabit(id: number): Habit {
    const h = this.db.prepare("SELECT * FROM habits WHERE id = ?").get(id);
    if (!h) throw notFound("Habit");
    const days = Array.from({ length: 7 }, () => false);
    for (const l of this.db.prepare("SELECT day FROM habit_logs WHERE habit_id = ?").all(id)) days[Number(l.day)] = true;
    return { id: Number(h.id), name: String(h.name), position: Number(h.position), days };
  }

  // ---------- notes ----------
  addNote(iso: string, text: string): Note {
    this.ensureWeek(iso);
    const count = Number(this.db.prepare("SELECT COUNT(*) AS n FROM notes WHERE week_id = ?").get(iso)?.n);
    if (count >= MAX_NOTES) throw new HttpError(422, `At most ${MAX_NOTES} notes per week`);
    const pos = Number(
      this.db.prepare("SELECT COALESCE(MAX(position), -1) + 1 AS p FROM notes WHERE week_id = ?").get(iso)?.p,
    );
    const res = this.db.prepare("INSERT INTO notes (week_id, text, position) VALUES (?, ?, ?)").run(iso, text, pos);
    return toNote(this.db.prepare("SELECT * FROM notes WHERE id = ?").get(Number(res.lastInsertRowid))!);
  }

  updateNote(id: number, text: string): Note {
    const r = this.db.prepare("UPDATE notes SET text = ?, updated_at = datetime('now') WHERE id = ?").run(text, id);
    if (r.changes === 0) throw notFound("Note");
    return toNote(this.db.prepare("SELECT * FROM notes WHERE id = ?").get(id)!);
  }

  deleteNote(id: number): void {
    if (this.db.prepare("DELETE FROM notes WHERE id = ?").run(id).changes === 0) throw notFound("Note");
  }

  // ---------- carryover ----------
  /**
   * Pulls unchecked items from the previous ISO week into `iso`.
   * Priorities fill empty priority slots first; everything else lands on Monday
   * (spilling into later days when Monday is full). Idempotent via the ledger.
   */
  carryover(iso: string): { carried: number; skipped: number } {
    this.ensureWeek(iso);
    const prev = addWeeks(iso, -1);
    return transaction(this.db, () => {
      const done = new Set(
        this.db.prepare("SELECT source FROM carryovers WHERE week_id = ?").all(iso).map((r) => String(r.source)),
      );
      const items = this.incompleteItems(prev).filter((i) => !done.has(i.source));
      const ledger = this.db.prepare("INSERT OR IGNORE INTO carryovers (week_id, source) VALUES (?, ?)");
      let carried = 0;
      let skipped = 0;
      for (const item of items) {
        let placed = false;
        if (item.kind === "priority") {
          const slot = this.db
            .prepare("SELECT id FROM priorities WHERE week_id = ? AND trim(text) = '' ORDER BY position LIMIT 1")
            .get(iso);
          if (slot) {
            this.db
              .prepare("UPDATE priorities SET text = ?, done = 0, carried_from = ?, updated_at = datetime('now') WHERE id = ?")
              .run(item.text, item.source, Number(slot.id));
            placed = true;
          }
        }
        if (!placed) {
          for (let day = 0; day < 7 && !placed; day++) {
            const n = Number(
              this.db.prepare("SELECT COUNT(*) AS n FROM entries WHERE week_id = ? AND day = ?").get(iso, day)?.n,
            );
            if (n < MAX_DAY_ENTRIES) {
              this.addEntry(iso, day, item.text, { carriedFrom: item.source });
              placed = true;
            }
          }
        }
        if (placed) {
          ledger.run(iso, item.source);
          carried++;
        } else skipped++;
      }
      return { carried, skipped };
    });
  }

  // ---------- search ----------
  search(query: string, limit = 50): SearchResult[] {
    const q = query.trim();
    if (!q) return [];
    const like = `%${q.replace(/[\\%_]/g, (c) => "\\" + c)}%`;
    const rows = this.db
      .prepare(
        `SELECT * FROM (
           SELECT 'entry' AS kind, id, week_id, day, text FROM entries
             WHERE text LIKE ? ESCAPE '\\'
           UNION ALL
           SELECT 'priority' AS kind, id, week_id, NULL AS day, text FROM priorities
             WHERE text LIKE ? ESCAPE '\\'
           UNION ALL
           SELECT 'note' AS kind, id, week_id, NULL AS day, text FROM notes
             WHERE text LIKE ? ESCAPE '\\'
         ) ORDER BY week_id DESC, CASE kind WHEN 'priority' THEN 0 WHEN 'entry' THEN 1 ELSE 2 END, day, id
         LIMIT ?`,
      )
      .all(like, like, like, limit);
    return rows.map((r) => {
      const week = String(r.week_id);
      const day = r.day === null ? null : Number(r.day);
      return {
        week,
        kind: r.kind as SearchResult["kind"],
        id: Number(r.id),
        day,
        date: day === null ? null : weekDates(week)[day],
        text: String(r.text),
      };
    });
  }
}
