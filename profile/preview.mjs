import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

async function preview() {
  const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8');
  const section = (theme) =>
    `<section id="${theme}"><main>${readme
      .replace(/<source[^>]*>/g, '')
      .replaceAll('-light.svg', `-${theme}.svg`)}</main></section>`;
  return `<!doctype html><html lang="en"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Profile README preview</title>
    <style>
      body{margin:0;font:15px system-ui;background:#fff}
      nav{position:sticky;top:0;background:#24292f;padding:14px;text-align:center}
      a{color:white;margin:0 12px}main a{margin:0}
      section{padding:26px 8px;scroll-margin-top:46px}
      #dark{background:#0d1117}#dark main{border-color:#3d444d}
      main{box-sizing:border-box;max-width:896px;margin:auto;padding:clamp(10px,3vw,24px);border:1px solid #d1d9e0;border-radius:6px}
      p{margin:0 0 16px}p:last-child{margin:0}img{vertical-align:middle}
    </style><nav><a href="#light">Light</a><a href="#dark">Dark</a></nav>
    ${section('light')}${section('dark')}</html>`;
}

const port = Number(process.env.PORT ?? 4173);
createServer(async ({ url }, res) => {
  try {
    const file = /^\/profile\/cards\/([\w-]+\.svg)$/.exec(url);
    if (url !== '/' && !file) return res.writeHead(404).end();
    const body = file ? await readFile(new URL(`cards/${file[1]}`, import.meta.url)) : await preview();
    res
      .writeHead(200, {
        'Content-Type': file ? 'image/svg+xml' : 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      })
      .end(body);
  } catch (err) {
    console.error(err);
    res.writeHead(500).end();
  }
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/`));
