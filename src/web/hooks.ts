import { useCallback, useEffect, useRef, useState } from "react";

/** Debounced auto-save for a text field. Flushes on blur/unmount. */
export function useAutosave(initial: string, save: (value: string) => void, delay = 500) {
  const [value, setValue] = useState(initial);
  const saved = useRef(initial);
  const timer = useRef<number | undefined>(undefined);
  const latest = useRef(value);
  const saveRef = useRef(save);
  saveRef.current = save;
  const focused = useRef(false);

  // Accept server-side changes when the user isn't editing.
  useEffect(() => {
    if (!focused.current && initial !== latest.current) {
      setValue(initial);
      latest.current = initial;
      saved.current = initial;
    }
  }, [initial]);

  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    if (latest.current !== saved.current) {
      saved.current = latest.current;
      saveRef.current(latest.current);
    }
  }, []);

  const onChange = useCallback(
    (next: string) => {
      setValue(next);
      latest.current = next;
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(flush, delay);
    },
    [delay, flush],
  );

  useEffect(() => () => flush(), [flush]);

  return {
    value,
    onChange,
    onFocus: () => {
      focused.current = true;
    },
    onBlur: () => {
      focused.current = false;
      flush();
    },
  };
}

export function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName);
}
