import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { addWeeks, currentIsoWeek, localCalendarDate, toYmd } from "../shared/isoWeek";
import type { SearchResult, WeekResponse } from "../shared/types";
import { createActions } from "./actions";
import { api } from "./api";
import { LeftPage } from "./components/LeftPage";
import { RightPage } from "./components/RightPage";
import { SaveIndicator } from "./components/SaveIndicator";
import { SearchModal } from "./components/SearchModal";
import { isTypingTarget } from "./hooks";
import { useWeekRoute } from "./route";

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

export function App() {
  const [iso, navigate] = useWeekRoute();
  const [week, setWeek] = useState<WeekResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [flashKey, setFlashKey] = useState<string | null>(null);
  const [carrying, setCarrying] = useState(false);
  const toastTimer = useRef<number | undefined>(undefined);
  const today = toYmd(localCalendarDate());

  const notify = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Load the requested week (latest request wins).
  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    api
      .getWeek(iso)
      .then((w) => !cancelled && setWeek(w))
      .catch((err: Error) => !cancelled && setLoadError(err.message));
    return () => {
      cancelled = true;
    };
  }, [iso]);

  useEffect(() => {
    if (week) document.title = `${week.id} · Paper Week`;
  }, [week]);

  useEffect(() => {
    if (!flashKey) return;
    const t = window.setTimeout(() => setFlashKey(null), 2200);
    return () => window.clearTimeout(t);
  }, [flashKey]);

  // Keyboard: ←/→ flip weeks, T for today, / or ⌘K / Ctrl+K to search.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((o) => !o);
        return;
      }
      if (searchOpen || isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "/") {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === "ArrowLeft") {
        navigate(addWeeks(iso, -1));
      } else if (e.key === "ArrowRight") {
        navigate(addWeeks(iso, 1));
      } else if (e.key.toLowerCase() === "t") {
        navigate(currentIsoWeek());
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [iso, navigate, searchOpen]);

  const actions = useMemo(() => (week ? createActions(week, setWeek, notify) : null), [week?.id, notify]); // eslint-disable-line react-hooks/exhaustive-deps

  const carry = async () => {
    if (!actions || !week) return;
    setCarrying(true);
    try {
      const res = await actions.carryover();
      notify(
        res.carried === 0
          ? "Nothing new to carry over."
          : `Carried ${res.carried} item${res.carried === 1 ? "" : "s"} over from ${week.previousWeek.id}${res.skipped ? ` (${res.skipped} didn't fit)` : ""}.`,
      );
    } catch {
      /* toast already shown */
    } finally {
      setCarrying(false);
    }
  };

  const jump = (r: SearchResult) => {
    setSearchOpen(false);
    setFlashKey(`${r.kind}:${r.id}`);
    navigate(r.week);
  };

  const current = currentIsoWeek();
  const ready = week && actions;

  return (
    <div className="app">
      <nav className="toolbar" aria-label="Week navigation">
        <div className="tb-group">
          <button type="button" className="tb-btn icon" aria-label="Previous week" title="Previous week (←)" onClick={() => navigate(addWeeks(iso, -1))}>
            ‹
          </button>
          <button type="button" className="tb-btn" aria-label="Today" title="This week (T)" disabled={iso === current} onClick={() => navigate(current)}>
            Today
          </button>
          <button type="button" className="tb-btn icon" aria-label="Next week" title="Next week (→)" onClick={() => navigate(addWeeks(iso, 1))}>
            ›
          </button>
          <span className="brand">
            Paper Week <span className="week-label" data-testid="week-label">{week?.id ?? iso}</span>
          </span>
        </div>
        <div className="tb-group">
          <button
            type="button"
            className="tb-btn"
            aria-label="Carry over"
            title={week ? `Pull unchecked items from ${week.previousWeek.id} into this week` : undefined}
            disabled={!week || week.id !== iso || week.previousWeek.carryable === 0 || carrying}
            onClick={carry}
          >
            ↪ Carry over{week && week.previousWeek.carryable > 0 ? <span className="badge" data-testid="carry-count">{week.previousWeek.carryable}</span> : null}
          </button>
          <button type="button" className="tb-btn" aria-label="Search" title="Search (/ or ⌘K)" onClick={() => setSearchOpen(true)}>
            ⌕ Search <kbd>{isMac ? "⌘K" : "Ctrl K"}</kbd>
          </button>
          <button type="button" className="tb-btn" aria-label="Print" title="Print or save as PDF" onClick={() => window.print()}>
            ⎙ Print
          </button>
          <SaveIndicator />
        </div>
      </nav>

      {loadError && !week && <div className="notice">Couldn't open this week: {loadError}</div>}
      {!ready && !loadError && <div className="notice">Opening notebook…</div>}
      {ready && (
        <main
          key={week.id}
          className={"spread" + (week.id !== iso ? " is-turning" : "")}
          data-testid="spread"
          data-week={week.id}
          aria-label={`Week ${week.id}`}
        >
          <LeftPage week={week} actions={actions} today={today} flashKey={flashKey} />
          <div className="spine" aria-hidden="true" />
          <div className="ribbon" aria-hidden="true" />
          <RightPage week={week} actions={actions} today={today} flashKey={flashKey} onNavigate={navigate} />
        </main>
      )}

      <p className="hint">
        <kbd>←</kbd> <kbd>→</kbd> flip weeks · <kbd>T</kbd> today · <kbd>/</kbd> search · everything saves as you write
      </p>

      {searchOpen && <SearchModal onClose={() => setSearchOpen(false)} onJump={jump} />}
      {toast && (
        <div className="toast" role="status" data-testid="toast">
          {toast}
        </div>
      )}
    </div>
  );
}
