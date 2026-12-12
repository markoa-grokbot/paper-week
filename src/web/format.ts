import { fromYmd, MONTHS_SHORT } from "../shared/isoWeek";

export function fmtWeekNumber(week: number): string {
  return `W${String(week).padStart(2, "0")}`;
}

export function fmtWeekTooltip(week: number): string {
  return `ISO week ${week}`;
}

export function fmtDay(ymd: string): string {
  const d = fromYmd(ymd);
  return `${MONTHS_SHORT[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

export function fmtRange(start: string, end: string): string {
  const a = fromYmd(start);
  const b = fromYmd(end);
  const sameMonth = a.getUTCMonth() === b.getUTCMonth();
  const sameYear = a.getUTCFullYear() === b.getUTCFullYear();
  const left = `${MONTHS_SHORT[a.getUTCMonth()]} ${a.getUTCDate()}${sameYear ? "" : `, ${a.getUTCFullYear()}`}`;
  const right = sameMonth && sameYear ? `${b.getUTCDate()}` : `${MONTHS_SHORT[b.getUTCMonth()]} ${b.getUTCDate()}`;
  return `${left} – ${right}, ${b.getUTCFullYear()}`;
}
