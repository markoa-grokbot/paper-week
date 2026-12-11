import { useState, type KeyboardEvent } from "react";
import { MAX_TEXT } from "../../shared/constants";
import { useAutosave } from "../hooks";
import { Check } from "./Check";

interface EntryLineProps {
  text: string;
  done: boolean;
  label: string;
  carried?: boolean;
  flash?: boolean;
  onText: (text: string) => void;
  onToggle: (done: boolean) => void;
  onDelete?: () => void;
  onEnter?: (el: HTMLInputElement) => void;
  placeholder?: string;
}

export function EntryLine({ text, done, label, carried, flash, onText, onToggle, onDelete, onEnter, placeholder }: EntryLineProps) {
  const field = useAutosave(text, onText);
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      field.onBlur();
      onEnter?.(e.currentTarget);
    } else if (e.key === "Backspace" && field.value === "" && onDelete) {
      e.preventDefault();
      onDelete();
    } else if (e.key === "Escape") {
      e.currentTarget.blur();
    }
  };
  return (
    <div className={"line" + (done ? " is-done" : "") + (flash ? " flash" : "")}>
      <Check checked={done} onToggle={onToggle} label={`Mark ${label} done`} />
      <input
        className="line-input"
        aria-label={label}
        value={field.value}
        maxLength={MAX_TEXT}
        placeholder={placeholder}
        spellCheck={false}
        onChange={(e) => field.onChange(e.target.value)}
        onFocus={field.onFocus}
        onBlur={field.onBlur}
        onKeyDown={onKeyDown}
      />
      {carried && (
        <span className="carried" title="Carried over from last week" aria-label="carried over">
          ↪
        </span>
      )}
      {onDelete && (
        <button type="button" className="line-delete" aria-label={`Delete ${label}`} onClick={onDelete} tabIndex={-1}>
          ×
        </button>
      )}
    </div>
  );
}

export function NewLine({ label, placeholder, onCreate, className = "" }: {
  label: string;
  placeholder?: string;
  className?: string;
  onCreate: (text: string) => Promise<unknown>;
}) {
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
    <div className={"line line-new " + className}>
      <span className="check ghost" aria-hidden="true" />
      <input
        className="line-input"
        data-newline
        aria-label={label}
        placeholder={placeholder}
        value={value}
        maxLength={MAX_TEXT}
        spellCheck={false}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            void submit();
          } else if (e.key === "Escape") {
            setValue("");
            e.currentTarget.blur();
          }
        }}
        onBlur={() => void submit()}
      />
    </div>
  );
}
