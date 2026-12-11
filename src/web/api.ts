import type {
  CarryoverResponse, DayEntry, Habit, Note, Priority, SearchResponse, WeekResponse,
} from "../shared/types";
import { track } from "./saveStatus";

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    let message = `${res.status} ${res.statusText}`;
    try {
      message = (await res.json()).error ?? message;
    } catch {
      /* not json */
    }
    throw new Error(message);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

const write = <T,>(method: string, url: string, body?: unknown) => track(request<T>(method, url, body));

export const api = {
  getWeek: (iso: string) => request<WeekResponse>("GET", `/api/weeks/${iso}`),
  search: (q: string) => request<SearchResponse>("GET", `/api/search?q=${encodeURIComponent(q)}`),

  addEntry: (iso: string, day: number, text: string) =>
    write<DayEntry>("POST", `/api/weeks/${iso}/days/${day}/entries`, { text }),
  updateEntry: (id: number, patch: { text?: string; done?: boolean }) => write<DayEntry>("PATCH", `/api/entries/${id}`, patch),
  deleteEntry: (id: number) => write<void>("DELETE", `/api/entries/${id}`),
  setDayMeta: (iso: string, day: number, patch: { mood?: string | null; weather?: string | null }) =>
    write("PUT", `/api/weeks/${iso}/days/${day}/meta`, patch),

  updatePriority: (id: number, patch: { text?: string; done?: boolean }) =>
    write<Priority>("PATCH", `/api/priorities/${id}`, patch),

  addHabit: (iso: string, name: string) => write<Habit>("POST", `/api/weeks/${iso}/habits`, { name }),
  renameHabit: (id: number, name: string) => write<Habit>("PATCH", `/api/habits/${id}`, { name }),
  deleteHabit: (id: number) => write<void>("DELETE", `/api/habits/${id}`),
  setHabitDay: (id: number, day: number, done: boolean) => write<Habit>("PUT", `/api/habits/${id}/days/${day}`, { done }),

  addNote: (iso: string, text: string) => write<Note>("POST", `/api/weeks/${iso}/notes`, { text }),
  updateNote: (id: number, text: string) => write<Note>("PATCH", `/api/notes/${id}`, { text }),
  deleteNote: (id: number) => write<void>("DELETE", `/api/notes/${id}`),

  carryover: (iso: string) => write<CarryoverResponse>("POST", `/api/weeks/${iso}/carryover`),
};
