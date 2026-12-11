import { useState } from "react";
import { MAX_HABITS, MAX_NOTES } from "../../shared/constants";
import { WEEKDAYS_LONG, WEEKDAYS_SHORT } from "../../shared/isoWeek";
import type { Habit, Note, WeekResponse } from "../../shared/types";
import type { WeekActions } from "../actions";
import { useAutosave } from "../hooks";
import { EntryLine } from "./Lines";
import { MiniCalendar } from "./MiniCalendar";

interface Props {
  week: WeekResponse;
  actions: WeekActions;
  today: string;
  flashKey: string | null;
  onNavigate: (iso: string) => void;
}

const NUMERALS = ["①", "②", "③"];

export function RightPage({ week, actions, today, flashKey, onNavigate }: Props) {
  const todayIndex = week.days.findIndex((d) => d.date === today);
  return (
    <div className="page page-right" data-testid="right-page">
      <header className="page-head right-head">
        <div>
          <div className="eyebrow">Week {week.week}</div>
          <div className="right-title">This week</div>
        </div>
        <MiniCalendar weekId={week.id} today={today} onNavigate={onNavigate} />
      </header>

      <section className="section priorities" aria-label="Top 3 priorities">
        <h2 className="section-title">Top 3</h2>
        {week.priorities.map((p, i) => (
          <div className="priority" key={p.id}>
            <span className="num" aria-hidden="true">
              {NUMERALS[i]}
            </span>
            <EntryLine
              text={p.text}
              done={p.done}
              carried={!!p.carriedFrom}
              flash={flashKey === `priority:${p.id}`}
              label={`Priority ${i + 1}`}
              placeholder={i === 0 ? "The one thing that matters most" : ""}
              onText={(text) => actions.updatePriority(p.id, { text })}
              onToggle={(done) => actions.updatePriority(p.id, { done })}
            />
          </div>
        ))}
      </section>

      <section className="section" aria-label="Habit tracker">
        <h2 className="section-title">Habits</h2>
        <table className="habits">
          <colgroup>
            <col />
            {WEEKDAYS_SHORT.map((d) => (
              <col key={d} className="habit-col" />
            ))}
            <col className="habit-del-col" />
          </colgroup>
          <thead>
            <tr>
              <th />
              {WEEKDAYS_SHORT.map((d, i) => (
                <th key={d} className={`wd-${i}${i === todayIndex ? " is-today" : ""}`} title={WEEKDAYS_LONG[i]}>
                  {d[0]}
                </th>
              ))}
              <th />
            </tr>
          </thead>
          <tbody>
            {week.habits.map((h, i) => (
              <HabitRow key={h.id} habit={h} index={i} actions={actions} todayIndex={todayIndex} />
            ))}
            {week.habits.length < MAX_HABITS && <NewHabitRow onCreate={actions.addHabit} />}
          </tbody>
        </table>
      </section>

      <section className="section notes" aria-label="Reflection and notes">
        <h2 className="section-title">Reflection &amp; notes</h2>
        {week.notes.map((n, i) => (
          <NoteBlock key={n.id} note={n} index={i} actions={actions} flash={flashKey === `note:${n.id}`} />
        ))}
        {week.notes.length < MAX_NOTES && <NewNote onCreate={actions.addNote} empty={week.notes.length === 0} />}
      </section>

      <footer className="quote" data-testid="quote">
        “{week.quote.text}”<span className="quote-author">{week.quote.author}</span>
      </footer>
    </div>
  );
}

function HabitRow({ habit, index, actions, todayIndex }: { habit: Habit; index: number; actions: WeekActions; todayIndex: number }) {
  const field = useAutosave(habit.name, (name) => {
    if (name.trim()) actions.renameHabit(habit.id, name.trim());
  });
  return (
    <tr>
      <td className="habit-name">
        <input
          aria-label={`Habit name ${index + 1}`}
          value={field.value}
          maxLength={60}
          spellCheck={false}
          onChange={(e) => field.onChange(e.target.value)}
          onFocus={field.onFocus}
          onBlur={field.onBlur}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
      </td>
      {habit.days.map((done, d) => (
        <td key={d} className={d === todayIndex ? "is-today" : undefined}>
          <button
            type="button"
            role="checkbox"
            aria-checked={done}
            aria-label={`${habit.name} on ${WEEKDAYS_LONG[d]}`}
            className={"hbox" + (done ? " on" : "")}
            onClick={() => actions.toggleHabit(habit.id, d, !done)}
          />
        </td>
      ))}
      <td>
        <button type="button" className="line-delete" aria-label={`Delete habit ${habit.name}`} onClick={() => actions.deleteHabit(habit.id)}>
          ×
        </button>
      </td>
    </tr>
  );
}

function NewHabitRow({ onCreate }: { onCreate: (name: string) => Promise<unknown> }) {
  const [value, setValue] = useState("");
  const submit = async () => {
    const name = value.trim();
    if (!name) return;
    setValue("");
    try {
      await onCreate(name);
    } catch {
      setValue(name);
    }
  };
  return (
    <tr className="habit-new">
      <td className="habit-name" colSpan={9}>
        <input
          aria-label="New habit"
          placeholder="+ add a habit"
          value={value}
          maxLength={60}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void submit();
            if (e.key === "Escape") e.currentTarget.blur();
          }}
          onBlur={() => void submit()}
        />
      </td>
    </tr>
  );
}

function NoteBlock({ note, index, actions, flash }: { note: Note; index: number; actions: WeekActions; flash: boolean }) {
  const field = useAutosave(note.text, (text) => actions.updateNote(note.id, text));
  const rows = Math.max(1, field.value.split("\n").length);
  return (
    <div className={"note" + (flash ? " flash" : "")}>
      <span className="note-dash" aria-hidden="true">
        —
      </span>
      <textarea
        aria-label={`Note ${index + 1}`}
        rows={rows}
        value={field.value}
        spellCheck={false}
        onChange={(e) => field.onChange(e.target.value)}
        onFocus={field.onFocus}
        onBlur={field.onBlur}
        onKeyDown={(e) => {
          if (e.key === "Escape") e.currentTarget.blur();
          if (e.key === "Backspace" && field.value === "") {
            e.preventDefault();
            actions.deleteNote(note.id);
          }
        }}
      />
      <button type="button" className="line-delete" aria-label={`Delete note ${index + 1}`} onClick={() => actions.deleteNote(note.id)} tabIndex={-1}>
        ×
      </button>
    </div>
  );
}

function NewNote({ onCreate, empty }: { onCreate: (text: string) => Promise<unknown>; empty: boolean }) {
  const [value, setValue] = useState("");
  const submit = async () => {
    const text = value.trim();
    if (!text) return;
    setValue("");
    try {
      await onCreate(text);
    } catch {
      setValue(text);
    }
  };
  return (
    <div className="note note-new">
      <span className="note-dash" aria-hidden="true">
        —
      </span>
      <textarea
        aria-label="New note"
        rows={1}
        placeholder={empty ? "How did this week feel? What did you notice?" : "Another thought…"}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            void submit();
          }
          if (e.key === "Escape") e.currentTarget.blur();
        }}
        onBlur={() => void submit()}
      />
    </div>
  );
}
