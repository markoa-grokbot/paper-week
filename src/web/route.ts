import { useEffect, useState } from "react";
import { currentIsoWeek, isValidIsoWeek } from "../shared/isoWeek";

function weekFromLocation(): string {
  const m = /^\/week\/(\d{4}-W\d{2})\/?$/.exec(window.location.pathname);
  return m && isValidIsoWeek(m[1]) ? m[1] : currentIsoWeek();
}

export function useWeekRoute(): [string, (iso: string) => void] {
  const [week, setWeek] = useState(weekFromLocation);

  useEffect(() => {
    const want = `/week/${week}`;
    if (window.location.pathname !== want) window.history.replaceState(null, "", want);
    const onPop = () => setWeek(weekFromLocation());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const navigate = (iso: string) => {
    if (!isValidIsoWeek(iso) || iso === week) return;
    window.history.pushState(null, "", `/week/${iso}`);
    setWeek(iso);
  };
  return [week, navigate];
}
