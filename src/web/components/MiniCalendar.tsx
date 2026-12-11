import { monthGrid, MONTHS_SHORT, weekMonth } from "../../shared/isoWeek";

export function MiniCalendar({ weekId, today, onNavigate }: { weekId: string; today: string; onNavigate: (iso: string) => void }) {
  const { year, monthIndex } = weekMonth(weekId);
  const rows = monthGrid(year, monthIndex);
  return (
    <div className="minical" data-testid="mini-calendar">
      <div className="mc-title">
        {MONTHS_SHORT[monthIndex]} <span>{year}</span>
      </div>
      <table>
        <thead>
          <tr>
            <th className="mc-wkh">wk</th>
            {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
              <th key={i} className={`wd-${i}`}>
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.isoWeek}
              className={row.isoWeek === weekId ? "is-active" : undefined}
              onClick={() => onNavigate(row.isoWeek)}
            >
              <td>
                <button type="button" className="mc-wk" aria-label={`Go to week ${row.isoWeek}`} onClick={(e) => {
                  e.stopPropagation();
                  onNavigate(row.isoWeek);
                }}>
                  {row.isoWeek.slice(-2)}
                </button>
              </td>
              {row.cells.map((c) => (
                <td
                  key={c.date}
                  className={`wd-${c.weekday}${c.inMonth ? "" : " out"}${c.date === today ? " is-today" : ""}`}
                >
                  {c.day}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
