export function Check({ checked, onToggle, label }: { checked: boolean; onToggle: (next: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      className={"check" + (checked ? " is-checked" : "")}
      onClick={() => onToggle(!checked)}
    >
      <svg viewBox="0 0 12 12" aria-hidden="true">
        <path d="M2.2 6.6 5 9.2 10 2.6" />
      </svg>
    </button>
  );
}
