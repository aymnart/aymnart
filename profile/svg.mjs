import { readFile } from 'node:fs/promises';
import subset from 'subset-font';
import * as icons from 'simple-icons';

const font = await readFile(
  new URL(import.meta.resolve('@fontsource/jetbrains-mono/files/jetbrains-mono-latin-600-normal.woff2')),
);
const fonts = new Map();
export const escape = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
export const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
export const motion = (delay, kind = 'pop') => `class="${kind}" style="--d:${Math.round(delay)}ms"`;
export const group = (content, delay, kind) => `<g ${motion(delay, kind)}>${content}</g>`;
export const rect = (x, y, w, h, fill, r = 3, attrs = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${attrs}/>`;
export const cell = (x, y, s, color, d, kind) =>
  rect(x, y, s, s, color, Math.min(4, s / 5), d == null ? '' : motion(d, kind));

const normalize = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const logos = new Map(Object.values(icons).map((icon) => [normalize(icon.title), icon.path]));
logos.set('bash', logos.get('gnubash'));
const lines = {
  Email: 'M2 5H22V19H2Z M2 5L12 13L22 5',
  LinkedIn: 'M2 2H22V22H2Z M7 10V18M7 6V7M11 18V10M11 14C11 9 18 8 18 14V18',
  Playwright: 'M3 4Q12 8 21 4V12Q21 18 12 22Q3 18 3 12Z M7 10H9M15 10H17M8 14Q12 18 16 14',
  Instagram:
    'M6 2H18Q22 2 22 6V18Q22 22 18 22H6Q2 22 2 18V6Q2 2 6 2ZM17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12M17 6H19',
};
export function logo(name, x, y, size, color) {
  const path = logos.get(normalize(name));
  const line = lines[name] ?? 'M8 5L1 12L8 19M16 5L23 12L16 19M14 3L10 21';
  return `<g transform="translate(${x} ${y}) scale(${size / 24})"><path ${
    path ? `fill="${color}" d="${path}"` : `fill="none" stroke="${color}" stroke-width="2" d="${line}"`
  }/></g>`;
}

export function drawing(dark) {
  const [bg, border, ink, muted, ...rest] = (
    dark
      ? '#050603 #191C13 #F4F6F1 #A3A69E #0C0F06 #232E04 #475B00 #85A800 #CAFD00 #1B2308 #394A00 #ACD800'
      : '#F5F9F3 #D7E4D3 #121811 #60655F #E6EEE3 #B6D5AC #81B570 #38860E #225C00 #D4E4CF #95BF87 #2A7000'
  ).split(' ');
  const q = rest.slice(0, 5);
  const face = [rest[5], q[1], rest[6], q[2], q[3], rest[7], q[4]];
  let chars = '';
  function text(x, y, s, size = 23, color = ink, anchor = 'start', max = Infinity) {
    chars += s;
    const fit = Math.min(size, max / (String(s).length * 0.61));
    return `<text x="${x}" y="${y}" fill="${color}" font-size="${fit}" text-anchor="${anchor}">${escape(s)}</text>`;
  }
  function heading(title) {
    return (
      repeat(4, (i) => cell(32 + (i % 2) * 14, 31 + Math.floor(i / 2) * 14, 11, q[[2, 4, 3, 1][i]], i * 90)) +
      group(text(73, 54, title, 29), 120)
    );
  }
  async function svg(w, h, body) {
    const key = [...new Set(chars)].sort().join('');
    chars = '';
    if (!fonts.has(key))
      fonts.set(key, (await subset(font, key, { targetFormat: 'woff2' })).toString('base64'));
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<style>
@font-face{font-family:JB;src:url(data:font/woff2;base64,${fonts.get(key)}) format('woff2')}
text{font-family:JB,monospace}
@media (prefers-reduced-motion:no-preference){
 .pop,.flip,.drop,.grow,.lit,.streak{transform-box:fill-box;transform-origin:center;animation:pop 60s ease-out var(--d) infinite backwards}
 .flip{animation-name:flip}.drop{animation-name:drop}.grow{animation-name:grow;transform-origin:top}
 .lit{animation-name:lit}.streak{animation-name:streak}
}
@keyframes pop{0%,96.5%,100%{opacity:0;transform:scale(.4)}0.6%,95%{opacity:1;transform:scale(1)}}
@keyframes flip{0%,96.5%,100%{opacity:0;transform:scaleX(0)}1%,95%{opacity:1;transform:scaleX(1)}}
@keyframes drop{0%,96.5%,100%{opacity:0;transform:translateY(-36px)}0.8%,95%{opacity:1;transform:none}}
@keyframes grow{0%,96.5%,100%{transform:scaleY(0)}0.8%,95%{transform:scaleY(1)}}
@keyframes lit{0%,96.5%,100%{fill:var(--seed);opacity:.5}0.8%,3.8%,95%{fill:${q[4]};opacity:1}2.8%{fill:${q[2]}}}
@keyframes streak{0%,96.5%,100%{opacity:0}0.6%,1.6%{opacity:1;fill:var(--base)}2.2%,95%{opacity:1;fill:${q[4]}}}
</style>
${rect(1, 1, w - 2, h - 2, bg, 22, `stroke="${border}" stroke-width="2"`)}
${body}</svg>\n`;
  }
  return { bg, border, ink, muted, q, face, text, heading, svg };
}
