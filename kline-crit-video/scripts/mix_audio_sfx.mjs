#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

function parseArgs(argv) {
  const out = { start: 0, dur: 15, crits: '', whoosh: '', ticks: '', bgmVol: 0.88, sfxVol: 0.58 };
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
if (args.help || !args.video || !args.bgm || !args.out) {
  console.log('Usage: node mix_audio_sfx.mjs --video <silent.mp4> --bgm <audio> --out <final.mp4> [--start 0] [--dur 15] [--crits t1,t2,...] [--whoosh t1,...] [--ticks t1,...]');
  process.exit(args.help ? 0 : 1);
}

const SILENT_MP4 = path.resolve(args.video);
const BGM_SRC = path.resolve(args.bgm);
const FINAL_MP4 = path.resolve(args.out);
const WORK_DIR = path.dirname(FINAL_MP4);
const SFX_WAV = path.join(WORK_DIR, 'sfx_track.wav');
const MIX_WAV = path.join(WORK_DIR, 'mix_master.wav');
fs.mkdirSync(WORK_DIR, { recursive: true });

const SR = 44100;
const START = Number(args.start) || 0;
const DUR = Number(args.dur) || 15;
const N = Math.round(SR * DUR);

const parseTimes = str => !str ? [] : String(str).split(',').map(s => Number(s.trim())).filter(n => Number.isFinite(n) && n >= 0 && n < DUR);

function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1;
  };
}

const left = new Float32Array(N);
const right = new Float32Array(N);
const addSample = (idx, l, r) => { if (idx >= 0 && idx < N) { left[idx] += l; right[idx] += r; } };

function addCritHit(tSec, gain = 0.52, pitchMul = 1.0, pan = 0.0) {
  const rng = makeRng(Math.floor(tSec * 10000) + 7);
  const start = Math.floor(tSec * SR);
  const len = Math.floor(0.55 * SR);
  const gl = gain * (1 - Math.max(0, pan));
  const gr = gain * (1 + Math.min(0, pan));
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const dt = i / SR;
    const phase = 2 * Math.PI * (42 * dt + (125 / 28) * (1 - Math.exp(-dt * 28)));
    const sub = Math.sin(phase) * Math.exp(-dt * 7.2) * 0.72;
    const chime = (
      Math.sin(2 * Math.PI * 880 * pitchMul * dt) * 0.45 +
      Math.sin(2 * Math.PI * 1320 * pitchMul * dt) * 0.30 +
      Math.sin(2 * Math.PI * 1760 * pitchMul * dt) * 0.25
    ) * Math.exp(-dt * 9.5) * (1 - Math.exp(-dt * 280)) * 0.34;
    const n = rng();
    lp += 0.35 * (n - lp);
    const snap = lp * Math.exp(-dt * 55) * 0.42;
    const val = Math.tanh((sub + chime + snap) * 1.15);
    addSample(start + i, val * gl, val * gr);
  }
}

function addWhoosh(tSec, dur = 0.60, gain = 0.34) {
  const rng = makeRng(Math.floor(tSec * 997) + 13);
  const start = Math.floor(tSec * SR);
  const len = Math.floor(dur * SR);
  let lp = 0, hp = 0, prev = 0;
  for (let i = 0; i < len; i++) {
    const u = i / len;
    const env = Math.sin(u * Math.PI) * Math.pow(Math.sin(u * Math.PI), 0.6);
    const cutoff = 0.04 + 0.32 * Math.sin(u * Math.PI);
    lp += cutoff * (rng() - lp);
    hp = 0.96 * (hp + lp - prev);
    prev = lp;
    const pan = (u - 0.5) * 0.7;
    addSample(start + i, hp * env * gain * (1 - pan), hp * env * gain * (1 + pan));
  }
}

function addTick(tSec, freq = 1520, gain = 0.16) {
  const start = Math.floor(tSec * SR);
  const len = Math.floor(0.08 * SR);
  for (let i = 0; i < len; i++) {
    const dt = i / SR;
    const v = Math.sin(2 * Math.PI * freq * dt) * Math.exp(-dt * 48) * gain;
    addSample(start + i, v, v);
  }
}

// Intro subtle ticks
for (let i = 0; i < 6; i++) addTick(0.32 + i * 0.29, 1100 + i * 95, 0.08);
// Schedule crits, whooshes, ticks
const pitchSeq = [1.0, 1.18, 0.88, 1.25, 1.05];
parseTimes(args.crits).forEach((t, idx) => addCritHit(t, idx === 3 ? 0.58 : 0.50, pitchSeq[idx % pitchSeq.length], idx % 2 ? 0.06 : -0.04));
parseTimes(args.whoosh).forEach(t => addWhoosh(t, 0.62, 0.34));
parseTimes(args.ticks).forEach((t, idx) => addTick(t, idx % 2 ? 1568 : 1760, 0.18));

function writeWav(filePath, L, R, sr) {
  const dataBytes = L.length * 4;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(sr, 24);
  buf.writeUInt32LE(sr * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);
  for (let i = 0; i < L.length; i++) {
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), 44 + i * 4 + 2);
  }
  fs.writeFileSync(filePath, buf);
}

writeWav(SFX_WAV, left, right, SR);

const fadeOutStart = Math.max(0, DUR - 0.65).toFixed(2);
execFileSync('ffmpeg', [
  '-y',
  '-ss', String(START), '-t', String(DUR), '-i', BGM_SRC,
  '-i', SFX_WAV,
  '-filter_complex',
  `[0:a]aresample=44100,afade=t=in:st=0:d=0.18,afade=t=out:st=${fadeOutStart}:d=0.65,volume=${args.bgmVol}[bgm];` +
  `[1:a]volume=${args.sfxVol}[sfx];` +
  '[bgm][sfx]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,loudnorm=I=-14:TP=-1.2:LRA=9[out]',
  '-map', '[out]',
  '-c:a', 'pcm_s16le',
  MIX_WAV
], { stdio: 'inherit' });

execFileSync('ffmpeg', [
  '-y',
  '-i', SILENT_MP4,
  '-i', MIX_WAV,
  '-map', '0:v:0',
  '-map', '1:a:0',
  '-c:v', 'copy',
  '-c:a', 'aac',
  '-b:a', '192k',
  '-ar', '44100',
  '-shortest',
  '-movflags', '+faststart',
  FINAL_MP4
], { stdio: 'inherit' });

console.log('Delivered muxed MP4:', FINAL_MP4);
