import { addWeeks, currentIsoWeek } from "../shared/isoWeek";
import type { Store } from "./store";

interface SeedWeek {
  priorities: [string, boolean][];
  days: { mood?: string; weather?: string; entries: [string, boolean][] }[];
  habits: string[];
  /** habit index -> days done (0 = Mon) */
  logs: number[][];
  notes: string[];
}

const HABITS = ["Walk 30 min", "Read 20 pages", "No phone in bed", "Sketch"];

const TWO_WEEKS_AGO: SeedWeek = {
  priorities: [["Finish Q1 planning doc", true], ["Book ceramics wheel class", true], ["Clean up the inbox", true]],
  days: [
    { mood: "good", weather: "cloudy", entries: [["Weekly review + plan", true], ["Draft Q1 planning doc", true]] },
    { mood: "great", weather: "sunny", entries: [["Design partner call 10:00", true], ["Run along the Danube", true]] },
    { mood: "okay", weather: "rainy", entries: [["Dentist 9:30", true], ["Reply to Darko re: pricing", true]] },
    { mood: "good", weather: "cloudy", entries: [["Planning doc review", true], ["Pick up dry cleaning", true]] },
    { mood: "great", weather: "sunny", entries: [["Ship blog post", true], ["Dinner with friends", true]] },
    { mood: "great", weather: "sunny", entries: [["Farmers market", true], ["Ceramics class", true]] },
    { mood: "good", weather: "cloudy", entries: [["Long walk, no phone", true], ["Prep next week", true]] },
  ],
  habits: HABITS,
  logs: [[0, 1, 2, 4, 5, 6], [0, 2, 3, 6], [1, 2, 3, 4], [5]],
  notes: [
    "Good, steady week. The planning doc finally has a shape — writing it by hand first helped.",
    "Idea: try a no-meeting Wednesday morning.",
  ],
};

const LAST_WEEK: SeedWeek = {
  priorities: [["Launch announcement draft", true], ["Interview two candidates", false], ["Fix the bike brakes", false]],
  days: [
    { mood: "good", weather: "sunny", entries: [["Weekly review + plan", true], ["Launch draft v1", true]] },
    { mood: "okay", weather: "cloudy", entries: [["Candidate interview 14:00", true], ["Expense report", false]] },
    { mood: "great", weather: "sunny", entries: [["No-meeting morning ✓", true], ["Launch draft feedback", true]] },
    { mood: "low", weather: "rainy", entries: [["Call the landlord", false], ["Gym", true]] },
    { mood: "good", weather: "cloudy", entries: [["Team lunch", true], ["Order new notebook", true]] },
    { mood: "great", weather: "snowy", entries: [["Ceramics: trim the bowls", true]] },
    { mood: "good", weather: "cloudy", entries: [["Sunday reset", true], ["Call parents", true]] },
  ],
  habits: HABITS,
  logs: [[0, 2, 4, 5, 6], [0, 1, 2, 3, 6], [0, 2, 4], [5, 6]],
  notes: [
    "Busy but good. Wednesday mornings without meetings were the best hours of the week — keep it.",
    "Remember: the bowls need to dry slowly. Cover them with plastic.",
  ],
};

const THIS_WEEK: SeedWeek = {
  priorities: [["Publish launch post", false], ["", false], ["Plan holiday trip", false]],
  days: [
    { mood: "good", weather: "cloudy", entries: [["Weekly review + plan", true], ["Launch post final edits", true]] },
    { mood: "great", weather: "sunny", entries: [["Design partner demo 11:00", true], ["Run 5k", true]] },
    { mood: "good", weather: "cloudy", entries: [["No-meeting morning", true], ["Write the launch thread", false]] },
    { entries: [["Lunch with Ana", false], ["Book train tickets", false]] },
    { entries: [["Publish launch post 🎉", false]] },
    { entries: [["Ceramics: glaze day", false], ["Farmers market", false]] },
    { entries: [["Sunday reset + next week", false]] },
  ],
  habits: HABITS,
  logs: [[0, 1, 2], [0, 2], [1, 2], []],
  notes: ["Intention for the week: fewer tabs, more paper.", ""],
};

function apply(store: Store, iso: string, data: SeedWeek) {
  store.ensureWeek(iso);
  const week = store.getWeek(iso);
  // replace default habits with the seed's habits
  for (const h of week.habits) store.deleteHabit(h.id);
  const habits = data.habits.map((name) => store.addHabit(iso, name));
  data.logs.forEach((days, i) => days.forEach((d) => store.setHabitDay(habits[i].id, d, true)));
  data.priorities.forEach(([text, done], i) => store.updatePriority(week.priorities[i].id, { text, done }));
  data.days.forEach((day, i) => {
    if (day.mood || day.weather) store.setDayMeta(iso, i, { mood: day.mood ?? null, weather: day.weather ?? null });
    for (const [text, done] of day.entries) store.addEntry(iso, i, text, { done });
  });
  for (const n of data.notes) if (n) store.addNote(iso, n);
}

/** Seeds the current week and the two before it. Returns the seeded week ids. */
export function seed(store: Store, now: Date = new Date()): string[] {
  const current = currentIsoWeek(now);
  const weeks = [addWeeks(current, -2), addWeeks(current, -1), current];
  apply(store, weeks[0], TWO_WEEKS_AGO);
  apply(store, weeks[1], LAST_WEEK);
  apply(store, weeks[2], THIS_WEEK);
  return weeks;
}
