#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { spawn } from 'child_process';

function parseArgs(argv) {
  const out = { fps: 60, dur: 15, size: '1080x1080', workers: 4, out: 'video_silent.mp4', crf: 16 };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') { out.help = true; continue; }
    if (a.startsWith('--') && i + 1 < argv.length) {
      out[a.slice(2)] = argv[++i];
    }
  }
  return out;
}

const args = parseArgs(process.argv);
if (args.help || !args.project) {
  console.log('Usage: node render_60fps.mjs --project <dir> [--theme dark-neon|research-white|bloomberg-amber|cyber-glitch|vintage-newspaper|minimal-pro] [--fps 60] [--dur 15] [--size 1080x1080] [--workers 4] [--qa f1,f2,...] [--out video_silent.mp4] [--crf 16]');
  process.exit(args.help ? 0 : 1);
}

const require = createRequire(import.meta.url);
// Resolve workspace playwright-core
const pwCandidates = [
  path.resolve('lemo-opuscar-main/lemo-opuscar-main/node_modules/playwright-core'),
  'playwright-core',
  'playwright'
];
let chromium = null;
for (const c of pwCandidates) {
  try {
    chromium = require(c).chromium;
    if (chromium) break;
  } catch {}
}
if (!chromium) throw new Error('playwright-core not found in workspace or node_modules');

const chromeCandidates = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
].filter(Boolean);
const executablePath = chromeCandidates.find(p => fs.existsSync(p));
if (!executablePath) throw new Error('Chrome/Edge executable not found (set CHROME_PATH if custom)');

const DIR = path.resolve(args.project);
const themeQuery = args.theme ? `?theme=${encodeURIComponent(args.theme)}` : '';
const HTML_URL = 'file:///' + path.join(DIR, 'index.html').replace(/\\/g, '/') + themeQuery;
const QA_DIR = path.join(DIR, 'qa');
fs.mkdirSync(QA_DIR, { recursive: true });

const FPS = Number(args.fps) || 60;
const DUR = Number(args.dur) || 15;
const TOTAL_FRAMES = Math.round(FPS * DUR);
const WORKERS = Math.max(1, Math.min(6, Number(args.workers) || 4));
const [W, H] = String(args.size).split('x').map(Number);
const OUT_VIDEO = path.isAbsolute(args.out) ? args.out : path.join(DIR, args.out);

const defaultQa = [45, 160, 225, 306, 432, 575, 718, 816, Math.max(0, TOTAL_FRAMES - 15)];
const qaList = args.qa
  ? String(args.qa).split(',').map(s => Math.round(Number(s.trim()))).filter(n => Number.isFinite(n) && n >= 0 && n < TOTAL_FRAMES)
  : defaultQa.filter(n => n < TOTAL_FRAMES);
const QA_MAP = new Map(qaList.map((f, idx) => [f, `${String(idx + 1).padStart(2, '0')}_f${f}_${(f / FPS).toFixed(2)}s.png`]));

async function main() {
  const t0 = Date.now();
  console.log(`Rendering ${TOTAL_FRAMES} frames (${W}x${H} @ ${FPS}fps) with ${WORKERS} workers using ${path.basename(executablePath)}...`);
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu-sandbox',
      '--use-gl=angle',
      '--use-angle=swiftshader-webgl',
      '--enable-unsafe-swiftshader',
      '--force-color-profile=srgb'
    ]
  });

  const pages = [];
  for (let w = 0; w < WORKERS; w++) {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    page.on('pageerror', err => { console.error('PAGE ERROR:', err); process.exitCode = 1; });
    await page.goto(HTML_URL, { waitUntil: 'load' });
    await page.waitForFunction(() => window.READY === true);
    pages.push(page);
  }

  const ff = spawn('ffmpeg', [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'png',
    '-r', String(FPS),
    '-i', '-',
    '-c:v', 'libx264',
    '-profile:v', 'high',
    '-level', '4.2',
    '-g', String(Math.round(FPS / 2)),
    '-preset', 'medium',
    '-crf', String(args.crf),
    '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart',
    OUT_VIDEO
  ], { stdio: ['pipe', 'ignore', 'pipe'] });

  let ffErr = '';
  ff.stderr.on('data', d => { ffErr += d.toString(); });

  for (let base = 0; base < TOTAL_FRAMES; base += WORKERS) {
    const batch = [];
    for (let k = 0; k < WORKERS && base + k < TOTAL_FRAMES; k++) {
      const f = base + k;
      const page = pages[k];
      batch.push((async () => {
        await page.evaluate(frameIdx => window.renderFrame(frameIdx), f);
        const buf = await page.screenshot({ type: 'png' });
        if (QA_MAP.has(f)) {
          fs.writeFileSync(path.join(QA_DIR, QA_MAP.get(f)), buf);
        }
        return buf;
      })());
    }
    const bufs = await Promise.all(batch);
    for (const buf of bufs) {
      if (!ff.stdin.write(buf)) {
        await new Promise(res => ff.stdin.once('drain', res));
      }
    }
    if ((base % 120) === 0 || base + WORKERS >= TOTAL_FRAMES) {
      const done = Math.min(TOTAL_FRAMES, base + WORKERS);
      const sec = ((Date.now() - t0) / 1000).toFixed(1);
      console.log(`Rendered ${done}/${TOTAL_FRAMES} (${((done / TOTAL_FRAMES) * 100).toFixed(0)}%) in ${sec}s`);
    }
  }

  ff.stdin.end();
  await new Promise((res, rej) => {
    ff.on('close', code => code === 0 ? res() : rej(new Error(`ffmpeg exited ${code}: ${ffErr.slice(-500)}`)));
  });
  await browser.close();
  console.log(`Done: ${OUT_VIDEO} (${((Date.now() - t0) / 1000).toFixed(1)}s) | QA frames: ${QA_DIR}`);
}

main().catch(err => { console.error(err); process.exit(1); });
