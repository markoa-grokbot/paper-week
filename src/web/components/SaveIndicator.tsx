import { useSaveStatus } from "../saveStatus";

const TEXT = { idle: "All saved", saving: "Saving…", saved: "Saved", error: "Not saved" } as const;

export function SaveIndicator() {
  const { state, error } = useSaveStatus();
  return (
    <span className={`save-status is-${state}`} data-testid="save-status" data-state={state} title={error ?? undefined} role="status">
      <span className="dot" aria-hidden="true" />
      {TEXT[state]}
    </span>
  );
}
