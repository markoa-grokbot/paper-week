import type { Dispatch, SetStateAction } from "react";
import type { Day, WeekResponse } from "../shared/types";
import { api } from "./api";

export type WeekActions = ReturnType<typeof createActions>;

const ignore = () => {};

export function createActions(
  week: WeekResponse,
  setWeek: Dispatch<SetStateAction<WeekResponse | null>>,
  notify: (message: string) => void,
) {
  const iso = week.id;
  const update = (fn: (w: WeekResponse) => WeekResponse) => setWeek((w) => (w && w.id === iso ? fn(w) : w));
  const mapDays = (fn: (d: Day) => Day) => update((w) => ({ ...w, days: w.days.map(fn) }));
  const fail = (err: unknown) => {
    notify(err instanceof Error ? err.message : "Something went wrong");
    throw err;
  };

  return {
    async addEntry(day: number, text: string) {
      const entry = await api.addEntry(iso, day, text).catch(fail);
      mapDays((d) => (d.index === day ? { ...d, entries: [...d.entries, entry] } : d));
      return entry;
    },
    updateEntry(id: number, patch: { text?: string; done?: boolean }) {
      mapDays((d) => ({ ...d, entries: d.entries.map((e) => (e.id === id ? { ...e, ...patch } : e)) }));
      api.updateEntry(id, patch).catch(ignore);
    },
    deleteEntry(id: number) {
      mapDays((d) => ({ ...d, entries: d.entries.filter((e) => e.id !== id) }));
      api.deleteEntry(id).catch(ignore);
    },
    setDayMeta(day: number, patch: { mood?: string | null; weather?: string | null }) {
      mapDays((d) => (d.index === day ? { ...d, ...patch } : d));
      api.setDayMeta(iso, day, patch).catch(ignore);
    },
    updatePriority(id: number, patch: { text?: string; done?: boolean }) {
      update((w) => ({ ...w, priorities: w.priorities.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));
      api.updatePriority(id, patch).catch(ignore);
    },
    async addHabit(name: string) {
      const habit = await api.addHabit(iso, name).catch(fail);
      update((w) => ({ ...w, habits: [...w.habits, habit] }));
      return habit;
    },
    renameHabit(id: number, name: string) {
      update((w) => ({ ...w, habits: w.habits.map((h) => (h.id === id ? { ...h, name } : h)) }));
      api.renameHabit(id, name).catch(ignore);
    },
    deleteHabit(id: number) {
      update((w) => ({ ...w, habits: w.habits.filter((h) => h.id !== id) }));
      api.deleteHabit(id).catch(ignore);
    },
    toggleHabit(id: number, day: number, done: boolean) {
      update((w) => ({
        ...w,
        habits: w.habits.map((h) => (h.id === id ? { ...h, days: h.days.map((v, i) => (i === day ? done : v)) } : h)),
      }));
      api.setHabitDay(id, day, done).catch(ignore);
    },
    async addNote(text: string) {
      const note = await api.addNote(iso, text).catch(fail);
      update((w) => ({ ...w, notes: [...w.notes, note] }));
      return note;
    },
    updateNote(id: number, text: string) {
      update((w) => ({ ...w, notes: w.notes.map((n) => (n.id === id ? { ...n, text } : n)) }));
      api.updateNote(id, text).catch(ignore);
    },
    deleteNote(id: number) {
      update((w) => ({ ...w, notes: w.notes.filter((n) => n.id !== id) }));
      api.deleteNote(id).catch(ignore);
    },
    async carryover() {
      const res = await api.carryover(iso).catch(fail);
      update(() => res.week);
      return res;
    },
  };
}
