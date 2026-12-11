/**
 * ISO-8601 week math. All Dates here are treated as calendar dates in UTC
 * (midnight UTC), so there are no DST or timezone surprises.
 */
export interface IsoWeek {
  year: number;
  week: number;
}

const DAY_MS = 86_400_000;
export const ISO_WEEK_RE = /^(\d{4})-W(\d{2})$/;

export const WEEKDAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const WEEKDAYS_LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;
export const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

const pad2 = (n: number) => String(n).padStart(2, "0");

export function utcDate(year: number, monthIndex: number, day: number): Date {
  return new Date(Date.UTC(year, monthIndex, day));
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

/** YYYY-MM-DD for a UTC calendar date. */
export function toYmd(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

export function fromYmd(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return utcDate(y, m - 1, d);
}

/** ISO weekday, 0 = Monday … 6 = Sunday. */
export function isoWeekday(date: Date): number {
  return (date.getUTCDay() + 6) % 7;
}

/** The ISO week a UTC calendar date belongs to. */
export function isoWeekOf(date: Date): IsoWeek {
  const d = utcDate(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  // Thursday of this week decides the year.
  const thursday = addDays(d, 3 - isoWeekday(d));
  const year = thursday.getUTCFullYear();
  const week = Math.floor((thursday.getTime() - Date.UTC(year, 0, 1)) / DAY_MS / 7) + 1;
  return { year, week };
}

/** 52 or 53. December 28th is always in the last ISO week of its year. */
export function weeksInYear(year: number): number {
  return isoWeekOf(utcDate(year, 11, 28)).week;
}

export function formatIsoWeek({ year, week }: IsoWeek): string {
  return `${year}-W${pad2(week)}`;
}

/** Parses "2026-W50". Returns null for malformed or out-of-range weeks. */
export function parseIsoWeek(value: string): IsoWeek | null {
  const m = ISO_WEEK_RE.exec(value);
  if (!m) return null;
  const year = Number(m[1]);
  const week = Number(m[2]);
  if (year < 1000 || week < 1 || week > weeksInYear(year)) return null;
  return { year, week };
}

export function isValidIsoWeek(value: string): boolean {
  return parseIsoWeek(value) !== null;
}

/** Monday (UTC midnight) of the given ISO week. */
export function isoWeekStart({ year, week }: IsoWeek): Date {
  const jan4 = utcDate(year, 0, 4);
  const mondayOfWeek1 = addDays(jan4, -isoWeekday(jan4));
  return addDays(mondayOfWeek1, (week - 1) * 7);
}

function mustParse(iso: string): IsoWeek {
  const parsed = parseIsoWeek(iso);
  if (!parsed) throw new RangeError(`Invalid ISO week: ${iso}`);
  return parsed;
}

export function addWeeks(iso: string, n: number): string {
  return formatIsoWeek(isoWeekOf(addDays(isoWeekStart(mustParse(iso)), n * 7)));
}

/** The seven dates (YYYY-MM-DD) of an ISO week, Monday first. */
export function weekDates(iso: string): string[] {
  const start = isoWeekStart(mustParse(iso));
  return Array.from({ length: 7 }, (_, i) => toYmd(addDays(start, i)));
}

/** A UTC calendar date carrying the *local* year/month/day of `now`. */
export function localCalendarDate(now: Date = new Date()): Date {
  return utcDate(now.getFullYear(), now.getMonth(), now.getDate());
}

export function currentIsoWeek(now: Date = new Date()): string {
  return formatIsoWeek(isoWeekOf(localCalendarDate(now)));
}

export function compareIsoWeeks(a: string, b: string): number {
  const pa = mustParse(a);
  const pb = mustParse(b);
  return pa.year - pb.year || pa.week - pb.week;
}

export interface MonthCell {
  date: string;
  day: number;
  inMonth: boolean;
  weekday: number;
}

export interface MonthRow {
  isoWeek: string;
  cells: MonthCell[];
}

/** A Monday-first month grid for a mini calendar, one row per ISO week. */
export function monthGrid(year: number, monthIndex: number): MonthRow[] {
  const first = utcDate(year, monthIndex, 1);
  const last = utcDate(year, monthIndex + 1, 0);
  let cursor = addDays(first, -isoWeekday(first));
  const rows: MonthRow[] = [];
  while (cursor.getTime() <= last.getTime()) {
    const cells: MonthCell[] = [];
    for (let i = 0; i < 7; i++) {
      const d = addDays(cursor, i);
      cells.push({ date: toYmd(d), day: d.getUTCDate(), inMonth: d.getUTCMonth() === monthIndex, weekday: i });
    }
    rows.push({ isoWeek: formatIsoWeek(isoWeekOf(cursor)), cells });
    cursor = addDays(cursor, 7);
  }
  return rows;
}

/** The month a week "belongs to" — the month of its Thursday, like ISO years. */
export function weekMonth(iso: string): { year: number; monthIndex: number } {
  const thursday = addDays(isoWeekStart(mustParse(iso)), 3);
  return { year: thursday.getUTCFullYear(), monthIndex: thursday.getUTCMonth() };
}
