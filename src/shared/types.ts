export interface DayEntry {
  id: number;
  day: number;
  text: string;
  done: boolean;
  position: number;
  carriedFrom: string | null;
}

export interface Day {
  index: number;
  date: string;
  weekday: string;
  mood: string | null;
  weather: string | null;
  entries: DayEntry[];
}

export interface Priority {
  id: number;
  position: number;
  text: string;
  done: boolean;
  carriedFrom: string | null;
}

export interface Habit {
  id: number;
  name: string;
  position: number;
  /** Seven booleans, Monday first. */
  days: boolean[];
}

export interface Note {
  id: number;
  text: string;
  position: number;
  updatedAt: string;
}

export interface WeekResponse {
  id: string;
  year: number;
  week: number;
  startDate: string;
  endDate: string;
  days: Day[];
  priorities: Priority[];
  habits: Habit[];
  notes: Note[];
  quote: { text: string; author: string };
  previousWeek: {
    id: string;
    /** Unchecked, non-empty day entries + priorities in the previous week. */
    incomplete: number;
    /** Of those, how many have not been carried into this week yet. */
    carryable: number;
  };
  nextWeek: string;
}

export interface CarryoverResponse {
  carried: number;
  skipped: number;
  week: WeekResponse;
}

export type SearchKind = "entry" | "priority" | "note";

export interface SearchResult {
  week: string;
  kind: SearchKind;
  id: number;
  day: number | null;
  date: string | null;
  text: string;
}

export interface SearchResponse {
  query: string;
  results: SearchResult[];
}

export interface HealthResponse {
  status: "ok" | "error";
  db: "ok" | "error";
  version: string;
}
