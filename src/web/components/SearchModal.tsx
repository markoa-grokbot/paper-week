import { useEffect, useRef, useState, type ReactNode } from "react";
import type { SearchResult } from "../../shared/types";
import { api } from "../api";
import { fmtDay } from "../format";
import { weekDates, WEEKDAYS_SHORT } from "../../shared/isoWeek";

function highlight(text: string, q: string): ReactNode {
  const query = q.trim();
  if (!query) return text;
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx < 0) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark>{text.slice(idx, idx + query.length)}</mark>
      {text.slice(idx + query.length)}
    </>
  );
}

const KIND_LABEL: Record<SearchResult["kind"], string> = { entry: "day", priority: "top 3", note: "note" };

export function SearchModal({ onClose, onJump }: { onClose: () => void; onJump: (r: SearchResult) => void }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [selected, setSelected] = useState(0);
  const [loading, setLoading] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => input.current?.focus(), []);

  useEffect(() => {
    if (!q.trim()) {
      setResults([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const t = window.setTimeout(async () => {
      try {
        const res = await api.search(q);
        if (!cancelled) {
          setResults(res.results);
          setSelected(0);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [q]);

  return (
    <div className="search-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="search-card" role="dialog" aria-modal="true" aria-label="Search all weeks">
        <input
          ref={input}
          className="search-input"
          aria-label="Search all weeks"
          placeholder="Search every week…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") onClose();
            else if (e.key === "ArrowDown") {
              e.preventDefault();
              setSelected((s) => Math.min(s + 1, results.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setSelected((s) => Math.max(s - 1, 0));
            } else if (e.key === "Enter" && results[selected]) onJump(results[selected]);
          }}
        />
        <ul className="search-results" role="listbox">
          {results.map((r, i) => {
            const dates = weekDates(r.week);
            return (
              <li key={`${r.kind}:${r.id}`} role="option" aria-selected={i === selected}>
                <button
                  type="button"
                  data-testid="search-result"
                  className={"search-result" + (i === selected ? " is-selected" : "")}
                  onMouseEnter={() => setSelected(i)}
                  onClick={() => onJump(r)}
                >
                  <span className="sr-meta">
                    <span className="sr-week">{r.week}</span>
                    <span>{r.date ? `${WEEKDAYS_SHORT[r.day ?? 0]} ${fmtDay(r.date)}` : `${fmtDay(dates[0])} – ${fmtDay(dates[6])}`}</span>
                    <span className="sr-kind">{KIND_LABEL[r.kind]}</span>
                  </span>
                  <span className="sr-text">{highlight(r.text, q)}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="search-foot">
          {q.trim() && !loading && results.length === 0 ? (
            <span>Nothing written about “{q.trim()}” yet.</span>
          ) : (
            <span>
              <kbd>↑</kbd> <kbd>↓</kbd> to move · <kbd>Enter</kbd> to open · <kbd>Esc</kbd> to close
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
