/** Small, timeless lines — one per week, rotating by ISO week number. */
export const QUOTES: { text: string; author: string }[] = [
  { text: "Well begun is half done.", author: "Aristotle" },
  { text: "Nature does not hurry, yet everything is accomplished.", author: "Lao Tzu" },
  { text: "How we spend our days is, of course, how we spend our lives.", author: "Annie Dillard" },
  { text: "The secret of getting ahead is getting started.", author: "Proverb" },
  { text: "Little by little, one travels far.", author: "J. R. R. Tolkien" },
  { text: "Simplicity is the ultimate sophistication.", author: "Proverb" },
  { text: "Fall seven times, stand up eight.", author: "Japanese proverb" },
  { text: "What we plant in the soil of contemplation, we shall reap in the harvest of action.", author: "Meister Eckhart" },
  { text: "Do not wait to strike till the iron is hot; make it hot by striking.", author: "W. B. Yeats" },
  { text: "Even a journey of a thousand miles begins with a single step.", author: "Lao Tzu" },
  { text: "Write it on your heart that every day is the best day in the year.", author: "Ralph Waldo Emerson" },
  { text: "The quieter you become, the more you are able to hear.", author: "Rumi" },
  { text: "Make each day your masterpiece.", author: "John Wooden" },
  { text: "Rest is not idleness.", author: "John Lubbock" },
  { text: "We are what we repeatedly do.", author: "Will Durant" },
  { text: "One today is worth two tomorrows.", author: "Benjamin Franklin" },
  { text: "Done is better than perfect, but kind is better than done.", author: "Studio wall" },
  { text: "Tend the small garden in front of you.", author: "Studio wall" },
  { text: "Light tomorrow with today.", author: "Elizabeth Barrett Browning" },
  { text: "Paper is patient.", author: "Proverb" },
];

export function quoteForWeek(week: number) {
  return QUOTES[(week - 1) % QUOTES.length];
}
