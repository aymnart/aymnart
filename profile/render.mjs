import { createHash } from 'node:crypto';
import { mkdir, writeFile, copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import c from './config.json' with { type: 'json' };
import { activity, levels, shares, streaks } from './activity.mjs';
import { cell, drawing, escape, group, logo, rect, repeat } from './svg.mjs';
import { header, pixels } from './header.mjs';

const root = join(import.meta.dirname, '..');
const dir = join(root, 'profile/cards');
await mkdir(dir, { recursive: true });
await copyFile(
  join(root, 'node_modules/@fontsource/jetbrains-mono/LICENSE'),
  join(dir, 'JetBrains-Mono-LICENSE.txt'),
);
const data = await activity(c.username);
const face = await pixels(c.photo);
const days = data.weeks.flat();
const { longest, current } = streaks(days);
const langs = shares(data.languages);
const stats = {
  Commits: data.commits,
  PRs: data.prs,
  Issues: data.issues,
  Stars: data.stars,
  Repos: data.repos,
};
const rows = [];

function wrap(s, limit) {
  const lines = [''];
  for (const word of s.split(/\s+/)) {
    if (lines.at(-1).length + word.length >= limit && lines.at(-1)) lines.push('');
    lines[lines.length - 1] = `${lines.at(-1)} ${word}`.trim();
  }
  return lines;
}
const descriptions = c.projects.map((p) => wrap(p.description, 42));
const projectHeight = 146 + 32 * Math.max(2, ...descriptions.map((lines) => lines.length));

for (const theme of ['light', 'dark']) {
  const dark = theme === 'dark';
  const draw = drawing(dark);
  const { q, ink, muted, border, text, heading, svg } = draw;
  async function card(id, w, h, body, alt, link = '', usesData = false) {
    if (usesData && data.sample) {
      body += text(w === 1280 ? 870 : w - 30, 49, 'Sample data', 18, muted, 'end');
      alt = 'Sample data: ' + alt;
    }
    await writeFile(join(dir, `${id}-${theme}.svg`), await svg(w, h, body));
    if (dark) return;
    const width = w === 1280 ? 100 : w === 630 ? 49 : 23;
    const path = `profile/cards/${id}`;
    const picture = `<picture><source media="(prefers-color-scheme: dark)" srcset="${path}-dark.svg" /><source media="(prefers-color-scheme: light)" srcset="${path}-light.svg" /><img src="${path}-light.svg" width="${width}%" alt="${escape(alt)}" /></picture>`;
    if (link && !/^(https:\/\/|mailto:)/.test(link)) throw Error(`Invalid link for ${id}`);
    const previous = rows.at(-1);
    if (previous?.width !== width || (previous.items.length + 1) * width > 100) {
      rows.push({ width, items: [] });
    }
    rows.at(-1).items.push(link ? `<a href="${escape(link)}">${picture}</a>` : picture);
  }
  await card(
    'header',
    1280,
    420,
    header(draw, c, face, dark),
    `${c.name} (@${c.username}) — ${c.role}, ${c.location}`,
  );

  const log = c.about
    .map(([message, date], i) => {
      const y = 103 + i * 54;
      const hash = createHash('sha1').update(message).digest('hex').slice(0, 7);
      const branch = i ? group(rect(42, y - 54, 5, 54, q[2], 0), i * 300, 'grow') : '';
      return (
        branch +
        group(
          cell(35, y - 9, 19, q[i ? 3 : 4]) +
            text(83, y + 8, hash, 23, q[4]) +
            (!i ? text(210, y + 8, '(HEAD -> main)', 22, q[4]) : '') +
            text(i ? 210 : 415, y + 8, message, 24, ink, 'start', i ? 810 : 610) +
            text(1245, y + 8, date, 22, muted, 'end', 190),
          260 + i * 300,
        )
      );
    })
    .join('');
  await card(
    'about',
    1280,
    104 + c.about.length * 54,
    heading('git log --graph') + log,
    c.about.map(([m, d]) => `${d}: ${m}`).join('; '),
  );

  const tiles = c.stack
    .map((name, i) => {
      const x = 32 + (i % 8) * 154,
        y = 84 + Math.floor(i / 8) * 154;
      return group(
        rect(x, y, 138, 138, q[0], 12) +
          logo(name, x + 43, y + 24, 52, q[4]) +
          text(x + 69, y + 113, name, 20, ink, 'middle', 126),
        180 + 90 * i,
        'flip',
      );
    })
    .join('');
  await card(
    'stack',
    1280,
    100 + 154 * Math.ceil(c.stack.length / 8),
    heading('Stack') + tiles,
    c.stack.join(', '),
  );

  const max = Math.max(1, ...Object.values(stats));
  const towers = Object.entries(stats)
    .map(([label, n], i) => {
      const x = 79 + i * 118;
      const count = Math.ceil((9 * Math.log1p(n)) / Math.log1p(max));
      return (
        repeat(count * 3, (k) => {
          const row = Math.floor(k / 3);
          return cell(
            x - 31 + (k % 3) * 22,
            302 - row * 22,
            19,
            q[2 + Math.floor((row * 3) / count)],
            125 * i + row * 90 + (k % 3) * 25,
            'drop',
          );
        }) +
        group(
          text(x, 307 - count * 22, n, 25, ink, 'middle', 105) + text(x, 356, label, 21, muted, 'middle'),
          400 + i * 125 + count * 90,
        )
      );
    })
    .join('');
  await card(
    'stats',
    630,
    390,
    heading('GitHub stats') + towers,
    'Yearly contributions and public non-fork repository totals: ' +
      Object.entries(stats)
        .map(([k, v]) => `${k}: ${v}`)
        .join(', '),
    '',
    true,
  );

  const colors = [q[4], q[3], q[2], q[1], muted, ink];
  const cells = langs.flatMap(({ count }, i) => Array(count).fill(colors[i]));
  const grid = repeat(100, (i) =>
    cell(32 + (i % 10) * 27, 89 + Math.floor(i / 10) * 27, 23, cells[i] ?? q[0], i * 15),
  );
  const legend =
    langs
      .map(({ name, count }, i) => {
        const y = 229 + (i - (langs.length - 1) / 2) * 44;
        return group(
          cell(330, y - 16, 18, colors[i]) +
            text(362, y, name, 21, ink, 'start', 165) +
            text(598, y, `${count}%`, 21, muted, 'end'),
          i * 215 + 250,
        );
      })
      .join('') || text(330, 224, 'No language data', 21, muted);
  await card(
    'languages',
    630,
    390,
    heading('Languages') + grid + legend,
    'Language sizes: ' + (langs.map((p) => `${p.name} ${p.count}%`).join(', ') || 'No data'),
    '',
    true,
  );

  const pitch = Math.min(16, 850 / data.weeks.length);
  const graph = data.weeks
    .map((week, i) =>
      week
        .map((day) => {
          const x = 32 + i * pitch,
            y = 108 + day.weekday * 16;
          const color = q[levels.indexOf(day.contributionLevel)];
          const j = longest.indexOf(day);
          if (j < 0) return cell(x, y, 13, color, i * 16 + day.weekday * 20);
          return rect(
            x,
            y,
            13,
            13,
            q[4],
            3,
            `class="streak" style="--base:${color};--d:${Math.round(350 + (j * 1450) / longest.length)}ms"`,
          );
        })
        .join(''),
    )
    .join('');
  const range = (list) =>
    !list.length
      ? 'No active days'
      : list.length === 1
        ? list[0].date
        : `${list[0].date} / ${list.at(-1).date}`;
  const metrics = [
    ['contributions', data.total, days],
    ['current streak', current.length, current],
    ['longest streak', longest.length, longest],
  ];
  const summary = metrics
    .map(([label, n, list], i) =>
      group(
        text(925, 49 + i * 86, `${n} ${label}`, 24, i === 2 ? q[4] : ink) +
          text(925, 77 + i * 86, range(list), 19, muted),
        450 + i * 550,
      ),
    )
    .join('');
  const key =
    text(32, 260, 'Less', 18, muted) +
    repeat(5, (i) => cell(96 + i * 21, 246, 15, q[i], 900 + i * 70)) +
    text(210, 260, 'More', 18, muted);
  await card(
    'streak',
    1280,
    283,
    heading('Contribution streak') + graph + key + rect(896, 30, 2, 223, border) + summary,
    metrics.map(([label, n, list]) => `${label}: ${n} (${range(list)})`).join('; '),
    '',
    true,
  );

  await card(
    'projects',
    1280,
    86,
    heading('Featured projects') + repeat(4, (i) => cell(1144 + i * 27, 33, 20, q[i + 1], i * 175)),
    'Featured projects',
  );
  for (const [i, p] of c.projects.entries()) {
    const lines = descriptions[i]
      .map((s, j) => group(text(32, 98 + 32 * j, s, 22, muted, 'start', 565), 350 + j * 160))
      .join('');
    let x = 61 + Math.min(170, p.language.length * 12) + 22;
    const y = projectHeight - 42;
    const maxTag = Math.floor((598 - x) / p.tags.length) - 9;
    const tags = p.tags
      .map((tag, j) => {
        const w = Math.min(maxTag, tag.length * 11 + 26);
        const chip = group(
          rect(x, y - 24, w, 34, q[0], 6) + text(x + w / 2, y, tag, 18, q[4], 'middle', w - 12),
          920 + j * 145,
        );
        x += w + 9;
        return chip;
      })
      .join('');
    const arrow = `<path d="M575 53l19-19m-17 0h17v17" fill="none" stroke="${q[4]}" stroke-width="3"/>`;
    const body =
      group(text(32, 54, p.name, 29, ink, 'start', 508) + arrow, 120) +
      lines +
      group(cell(32, y - 15, 16, q[3]) + text(60, y, p.language, 20, ink, 'start', 170), 780) +
      tags;
    await card(
      `project-${i + 1}`,
      630,
      projectHeight,
      body,
      `${p.name}: ${p.description} ${p.language}, ${p.tags.join(', ')}`,
      p.url,
    );
  }
  for (const [name, url] of Object.entries(c.links)) {
    const link = name === 'Email' && url && !url.startsWith('mailto:') ? `mailto:${url}` : url;
    const body =
      group(logo(name, 32, 28, 40, url ? q[4] : muted), 80, 'flip') +
      group(text(94, 57, name, 26, url ? ink : muted), 400);
    await card(`link-${name.toLowerCase()}`, 296, 96, body, link ? name : `${name} (not configured)`, link);
  }
  await card(
    'footer',
    1280,
    104,
    group(text(32, 60, 'git push origin main', 23), 0) +
      repeat(29, (i) => cell(350 + i * 20, 44, 16, q[Math.floor(i / 8) + 1], 240 + 44 * i)) +
      group(text(1246, 60, 'Everything up-to-date', 22, q[4], 'end'), 1660),
    'git push origin main — Everything up-to-date',
  );
}
await writeFile(
  join(root, 'README.md'),
  rows.map(({ items }) => `<p align="center">\n  ${items.join('\n  ')}\n</p>\n`).join('\n'),
);
