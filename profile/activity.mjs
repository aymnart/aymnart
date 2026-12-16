import { readFile } from 'node:fs/promises';

export const levels = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];

export async function activity(username) {
  try {
    const data = JSON.parse(await readFile(new URL('data/github.json', import.meta.url)));
    if (data.username === username) return data;
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  const weeks = [];
  let total = 0;
  for (let i = 0; i < 365; i++) {
    const day = new Date(Date.UTC(2025, 0, i + 1));
    const weekday = day.getUTCDay();
    if (!weekday || !weeks.length) weeks.push([]);
    const count = Math.max(0, ((i * 31 + i * i * 7) % 43) - 15);
    weeks.at(-1).push({
      weekday,
      date: day.toISOString().slice(0, 10),
      contributionCount: count,
      contributionLevel: levels[Math.ceil(count / 7)],
    });
    total += count;
  }
  return {
    sample: true,
    weeks,
    total,
    commits: 812,
    prs: 52,
    issues: 16,
    stars: 98,
    repos: 25,
    languages: { TypeScript: 54, JavaScript: 24, Python: 12, CSS: 7, Shell: 3 },
  };
}

export function streaks(days, today = new Date().toISOString().slice(0, 10)) {
  let current = [],
    longest = [];
  for (const day of days) {
    if (day.contributionCount) current.push(day);
    else if (day.date !== today) current = [];
    if (current.length > longest.length) longest = current;
  }
  return { current, longest };
}

// Largest remainders keep the legend and the 100 cells in agreement.
export function shares(languages) {
  const sorted = Object.entries(languages)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1]);
  if (sorted.length > 6) sorted.push(['Other', sorted.splice(5).reduce((s, [, n]) => s + n, 0)]);
  const total = sorted.reduce((s, [, n]) => s + n, 0);
  const parts = sorted.map(([name, n]) => {
    const pct = (n * 100) / total;
    return { name, count: Math.floor(pct), remainder: pct % 1 };
  });
  const left = 100 - parts.reduce((s, p) => s + p.count, 0);
  for (const part of parts.toSorted((a, b) => b.remainder - a.remainder).slice(0, left)) part.count++;
  return parts.filter((p) => p.count);
}
