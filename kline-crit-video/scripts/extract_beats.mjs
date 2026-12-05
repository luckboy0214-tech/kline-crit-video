#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

function parseArgs(argv) {
  const out = { dur: 15, fps: 60, start: 'auto' };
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
if (args.help || !args.input || !args['out-dir']) {
  console.log('Usage: node extract_beats.mjs --input <audio-file> --out-dir <project-dir> [--start auto|<sec>] [--dur 15] [--fps 60]');
  process.exit(args.help ? 0 : 1);
}

const inputPath = path.resolve(args.input);
const outDir = path.resolve(args['out-dir']);
const dur = Number(args.dur) || 15;
const fps = Number(args.fps) || 60;
const sr = 22050;

fs.mkdirSync(outDir, { recursive: true });

// Step 1: Resolve startSec (auto-select best contrast/energy window if 'auto')
let startSec = args.start === 'auto' ? 0 : Number(args.start);
if (args.start === 'auto') {
  const rawAll = execFileSync('ffmpeg', [
    '-v', 'error', '-i', inputPath, '-ac', '1', '-ar', String(sr), '-f', 's16le', '-'
  ], { maxBuffer: 80 * 1024 * 1024 });
  const totalSec = Math.floor((rawAll.length / 2) / sr);
  const secRms = [];
  for (let s = 0; s < totalSec; s++) {
    let sum = 0;
    for (let i = s * sr; i < (s + 1) * sr; i++) {
      const v = rawAll.readInt16LE(i * 2) / 32768;
      sum += v * v;
    }
    secRms.push(Math.sqrt(sum / sr));
  }
  const cands = [];
  for (let s = 0; s <= Math.max(0, secRms.length - Math.ceil(dur)); s++) {
    const w = secRms.slice(s, s + Math.ceil(dur));
    const avg = w.reduce((a, b) => a + b, 0) / w.length;
    const dyn = Math.max(...w) - Math.min(...w);
    // Favor windows with quiet intro (first 2s lower) followed by high energy
    const intro = w.slice(0, 2).reduce((a, b) => a + b, 0) / Math.min(2, w.length);
    const body = w.slice(2).reduce((a, b) => a + b, 0) / Math.max(1, w.length - 2);
    const dropBonus = Math.max(0, body - intro) * 0.45;
    cands.push({ s, avg: +avg.toFixed(4), dyn: +dyn.toFixed(4), score: +(avg * 0.55 + dyn * 0.25 + dropBonus).toFixed(4) });
  }
  cands.sort((a, b) => b.score - a.score);
  startSec = cands.length ? cands[0].s : 0;
  console.log('Top 5 candidate windows:', JSON.stringify(cands.slice(0, 5)));
  console.log(`Selected startSec = ${startSec}s (dur = ${dur}s)`);
}

// Step 2: Extract 60fps full-band RMS and <180Hz bass/kick envelope
const totalFrames = Math.round(dur * fps);
const rawFull = execFileSync('ffmpeg', [
  '-v', 'error', '-ss', String(startSec), '-t', String(dur), '-i', inputPath,
  '-ac', '1', '-ar', String(sr), '-f', 's16le', '-'
], { maxBuffer: 30 * 1024 * 1024 });
const rawBass = execFileSync('ffmpeg', [
  '-v', 'error', '-ss', String(startSec), '-t', String(dur), '-i', inputPath,
  '-af', 'lowpass=f=180', '-ac', '1', '-ar', String(sr), '-f', 's16le', '-'
], { maxBuffer: 30 * 1024 * 1024 });

const spf = sr / fps;
const rms = [], bass = [];
for (let f = 0; f < totalFrames; f++) {
  const s0 = Math.floor(f * spf);
  const s1 = Math.min(Math.floor((f + 1) * spf), rawFull.length / 2);
  let sf = 0, sb = 0, cnt = Math.max(1, s1 - s0);
  for (let i = s0; i < s1; i++) {
    const vf = rawFull.readInt16LE(i * 2) / 32768;
    const vb = rawBass.readInt16LE(i * 2) / 32768;
    sf += vf * vf;
    sb += vb * vb;
  }
  rms.push(Math.sqrt(sf / cnt));
  bass.push(Math.sqrt(sb / cnt));
}

const maxR = Math.max(...rms, 1e-6);
const maxB = Math.max(...bass, 1e-6);
const normR = rms.map(v => +(v / maxR).toFixed(4));
const normB = bass.map(v => +(v / maxB).toFixed(4));

const kicks = [];
for (let f = 3; f < totalFrames - 3; f++) {
  const diff = normB[f] - (normB[f - 2] + normB[f - 3]) / 2;
  if (diff > 0.22 && normB[f] >= normB[f - 1] && normB[f] >= normB[f + 1]) {
    const t = +(f / fps).toFixed(3);
    if (!kicks.length || t - kicks[kicks.length - 1].t > 0.35) {
      kicks.push({ f, t, b: normB[f], r: normR[f], d: +diff.toFixed(3) });
    }
  }
}

const payload = { input: path.basename(inputPath), startSec, dur, fps, rms: normR, bass: normB, kicks };
const jsonPath = path.join(outDir, 'audio_env.json');
const jsPath = path.join(outDir, 'audio_env.js');
fs.writeFileSync(jsonPath, JSON.stringify(payload, null, 2), 'utf8');
fs.writeFileSync(jsPath, 'window.AUDIO_ENV = ' + JSON.stringify(payload) + ';\n', 'utf8');

console.log(`Wrote ${jsonPath} and ${jsPath}`);
console.log('Detected kick peaks:', kicks.map(k => `${k.t}s(b=${k.b},d=${k.d})`).join(', '));
