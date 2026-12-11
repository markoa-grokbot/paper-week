import { MAX_DAY_ENTRIES, MOODS, WEATHERS } from "../../shared/constants";
import { fromYmd, MONTHS_LONG, MONTHS_SHORT, WEEKDAYS_LONG, weekMonth } from "../../shared/isoWeek";
import type { Day, WeekResponse } from "../../shared/types";
import type { WeekActions } from "../actions";
import { fmtRange } from "../format";
import { EntryLine, NewLine } from "./Lines";

interface Props {
  week: WeekResponse;
  actions: WeekActions;
  today: string;
  flashKey: string | null;
}

export function LeftPage({ week, actions, today, flashKey }: Props) {
  const { year, monthIndex } = weekMonth(week.id);
  return (
    <div className="page page-left" data-testid="left-page">
      <header className="page-head">
        <div>
          <span className="month">{MONTHS_LONG[monthIndex]}</span>
          <span className="year">{year}</span>
        </div>
        <div className="head-right">
          <span className="range">{fmtRange(week.startDate, week.endDate)}</span>
          <span className="wk">
            W<span className="wk-num">{String(week.week).padStart(2, "0")}</span>
          </span>
        </div>
      </header>
      <div className="bands">
        {week.days.map((day) => (
          <DayBand key={day.index} day={day} actions={actions} isToday={day.date === today} flashKey={flashKey} />
        ))}
      </div>
    </div>
  );
}

function DayBand({ day, actions, isToday, flashKey }: { day: Day; actions: WeekActions; isToday: boolean; flashKey: string | null }) {
  const date = fromYmd(day.date);
  const dayName = WEEKDAYS_LONG[day.index];
  const focusNewLine = (el: HTMLElement) => {
    el.closest(".band")?.querySelector<HTMLInputElement>("input[data-newline]")?.focus();
  };
  return (
    <section className={`band wd-${day.index}${isToday ? " is-today" : ""}`} data-testid={`day-${day.index}`} data-date={day.date}>
      <div className="band-date">
        <span className="band-num">{date.getUTCDate()}</span>
        <span className="band-wd">{day.weekday}</span>
        {date.getUTCDate() === 1 && <span className="band-month">{MONTHS_SHORT[date.getUTCMonth()]}</span>}
      </div>
      <div className="band-lines">
        {day.entries.map((e, i) => (
          <EntryLine
            key={e.id}
            text={e.text}
            done={e.done}
            carried={!!e.carriedFrom}
            flash={flashKey === `entry:${e.id}`}
            label={`${dayName} entry ${i + 1}`}
            onText={(text) => actions.updateEntry(e.id, { text })}
            onToggle={(done) => actions.updateEntry(e.id, { done })}
            onDelete={() => actions.deleteEntry(e.id)}
            onEnter={focusNewLine}
          />
        ))}
        {day.entries.length < MAX_DAY_ENTRIES && (
          <NewLine
            label={`New entry for ${dayName}`}
            placeholder={day.entries.length === 0 ? "…" : ""}
            onCreate={(text) => actions.addEntry(day.index, text)}
          />
        )}
      </div>
      <div className="band-meta">
        <Stamp
          options={WEATHERS}
          value={day.weather}
          label={`${dayName} weather`}
          onChange={(weather) => actions.setDayMeta(day.index, { weather })}
        />
        <Stamp options={MOODS} value={day.mood} label={`${dayName} mood`} onChange={(mood) => actions.setDayMeta(day.index, { mood })} />
      </div>
    </section>
  );
}

function Stamp({ options, value, label, onChange }: {
  options: readonly { value: string; glyph: string; label: string }[];
  value: string | null;
  label: string;
  onChange: (value: string | null) => void;
}) {
  const idx = options.findIndex((o) => o.value === value);
  const current = idx >= 0 ? options[idx] : null;
  const next = idx + 1 < options.length ? options[idx + 1].value : null;
  return (
    <button
      type="button"
      className={"stamp" + (current ? " is-set" : "")}
      aria-label={`${label}: ${current ? current.label : "none"}`}
      title={`${label}: ${current ? current.label : "none"} (click to change)`}
      onClick={() => onChange(next)}
    >
      {current ? current.glyph : "·"}
    </button>
  );
}
