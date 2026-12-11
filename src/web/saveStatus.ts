import { useSyncExternalStore } from "react";

export type SaveState = "idle" | "saving" | "saved" | "error";

let pending = 0;
let state: SaveState = "idle";
let lastError: string | null = null;
const listeners = new Set<() => void>();

function set(next: SaveState) {
  state = next;
  listeners.forEach((l) => l());
}

export function track<T>(promise: Promise<T>): Promise<T> {
  pending++;
  set("saving");
  return promise.then(
    (v) => {
      pending--;
      if (pending === 0) set(lastError ? "error" : "saved");
      lastError = null;
      return v;
    },
    (err: unknown) => {
      pending--;
      lastError = err instanceof Error ? err.message : String(err);
      set("error");
      throw err;
    },
  );
}

export function useSaveStatus(): { state: SaveState; error: string | null } {
  const s = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
  return { state: s, error: lastError };
}

export const hasPendingSaves = () => pending > 0;
