export const MAX_DAY_ENTRIES = 5;
export const PRIORITY_SLOTS = 3;
export const MAX_HABITS = 8;
export const MAX_NOTES = 12;
export const MAX_TEXT = 280;
export const MAX_NOTE_TEXT = 2000;

export const MOODS = [
  { value: "great", glyph: "✿", label: "Great" },
  { value: "good", glyph: "◡", label: "Good" },
  { value: "okay", glyph: "–", label: "Okay" },
  { value: "low", glyph: "︵", label: "Low" },
] as const;

export const WEATHERS = [
  { value: "sunny", glyph: "☀", label: "Sunny" },
  { value: "cloudy", glyph: "☁", label: "Cloudy" },
  { value: "rainy", glyph: "☂", label: "Rainy" },
  { value: "snowy", glyph: "❄", label: "Snowy" },
] as const;

export type Mood = (typeof MOODS)[number]["value"];
export type Weather = (typeof WEATHERS)[number]["value"];

export const DEFAULT_HABITS = ["Walk 30 min", "Read 20 pages", "No phone in bed", "Sketch"];
