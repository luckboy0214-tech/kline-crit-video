---
name: kline-crit-video
description: >-
  Creates silky 60fps quant K-line breakout and real-time intraday stock animation
  videos across 6 built-in visual themes (Dark-Neon Quant, Institutional White Report,
  Bloomberg Black-Amber Terminal, Cyberpunk Neon Glitch, Vintage Financial Newspaper,
  and Ultra-Clean Minimal Pro) with beat-synced VFX, procedural SFX, and automated
  visual QA. Use when the user asks to create a K-line chart video, stock fluctuation
  animation, volume-price breakout short video, or beat-synced financial chart.
---

# K-Line & Intraday Crit-Hit Video Production (60fps · 6 Themes)

Build a deterministic 60fps HTML5 Canvas financial motion video combining daily K-line
breakouts, a clean scanline morph into today's real intraday curve, theme-adaptive
beat-synced VFX, procedural kinetic SFX, and loudness-normalized BGM mixing.

## Inputs to Confirm or Resolve
- **Ticker & Date**: Stock/index name, code, and target trading date (fetch real OHLC, intraday anchors, turnover, and peer indices via web search if not supplied).
- **Theme / Style** (6 built-in presets, selectable via `DEFAULT_THEME` or `--theme <id>`):
  - `dark-neon` *(default)* — 暗黑霓虹量化暴击风 (full 6-layer crit VFX + cinema recoil)
  - `research-white` — 白底极简投研研报风 (editorial institutional white report, subtle pulse, zero shake)
  - `bloomberg-amber` — 彭博黑橙终端风 (pure black `#000000`, `#FF9900` `GP <GO>` bar, sharp zero-radius panes, `F1–F5` keys)
  - `cyber-glitch` — 赛博霓虹故障风 (midnight violet synthwave grid, chamfered cyan/magenta HUD, RGB-split glitch, CRT scanlines)
  - `vintage-newspaper` — 复古金融报纸风 (FT salmon-parchment paper grain, serif masthead, engraved ink candles, red rubber stamps)
  - `minimal-pro` — 极简无特效专业复盘风 (matte TradingView Pro dark, zero glow/particles/shake, calm S/R bands)
- **Duration & Aspect**: Default `15.0s` (`900` frames @ `60fps`), `1080×1080` (adaptable to `1080×1920` or `1920×1080`).
- **Color Convention**: A-share red-up / green-down by default; swap for US/crypto markets.
- **Music**: Target audio file (e.g. `音频/WeNever.mp3`).

> Note: If the user references `motion/MotionGit-量价图表：K线突破与分时动画*.motion`, preserve the original `.motion` package untouched—its v1.0.0 schema only accepts 3 titles + 4 colors on fixed 49.2s synthetic data and cannot inject real OHLC or custom themes/VFX.

## Workflow

### 1. Extract Beats & 60fps Audio Envelope
Run [extract_beats.mjs](./scripts/extract_beats.mjs) to locate the highest-contrast segment (or use a specified `--start`), extract `<180Hz` kick timestamps, and write `audio_env.json` + `audio_env.js` into a fresh project directory:

```powershell
node .agents/skills/kline-crit-video/scripts/extract_beats.mjs --input "音频/WeNever.mp3" --out-dir "<project-dir>" --dur 15 --fps 60
```

### 2. Prepare Project HTML from 6-Theme Starter Template
Copy [template-index.html](./resources/template-index.html) to `<project-dir>/index.html` (never overwrite previous deliveries). Update:
- `DEFAULT_THEME` (one of the 6 theme IDs above; can also be overridden at render time via `--theme <id>`)
- `META`, `DAILY` (recent 10–14 trading days ending on target date), and `INTRA_ANCHORS` + `PREV_CLOSE` (real intraday open/high/low/close & key time nodes)
- Header/footer ticker copy, breadth chips, and crit/callout text
- Beat constants (`T_CRIT1`, `T_DOUBLE`, `T_CRIT2`, `T_MORPH_START`, `T_INTRA_HIGH`, `T_CRIT3`, `T_FINALE`) aligned to the exact kick timestamps from Step 1

Consult [themes-spec.md](./references/themes-spec.md) (with visual previews in `references/previews/`) and [visual-and-vfx-spec.md](./references/visual-and-vfx-spec.md) for theme palettes, typography, and VFX invariants.

### 3. Critical Motion & Timing Invariants (Do Not Skip)
- **Silky Anti-Judder Crit Physics**: For kinetic themes (`dark-neon`, `cyber-glitch`, `bloomberg-amber`), use low-frequency C² directional spring recoil (`ω = 22–29 rad/s`, smooth 0-onset via `1 - exp(-42·dt)`), `smoothImpulse` zoom punch, 5-tap Gaussian-smoothed `AUDIO_ENV`, and cached procedural textures (`vintage-newspaper` grain, `cyber-glitch` scanlines). For calm themes (`research-white`, `minimal-pro`), keep `shakeScale = 0.0`.
- **C¹ Continuous-Velocity Hermite Intraday Progress**: Map `intraProgress` with cubic Hermite splines (`T_INTRA_START → T_INTRA_HIGH → T_CRIT3 → T_FINALE`) with non-zero midpoint tangents so the comet glides cleanly through every anchor without stalling.
- **Zero-Ghosting Scanline Morph**: Use strict `ctx.clip()` split at `wipeX` so Daily K and Intraday never bleed over each other during the wipe.
- **Zero Badge Overlap & Theme Contrast**: Callout plates must use near-opaque theme-matched backgrounds, explicit `holdDur`/`fadeDur` so consecutive badges never overlap, and safe coordinates clear of high/low price pins.

### 4. Render 60fps Video & QA Keyframes
Run [render_60fps.mjs](./scripts/render_60fps.mjs) (uses Node.js + workspace `playwright-core` + local Chrome/Edge, 4 workers piping PNG directly into FFmpeg `libx264 CRF 16 yuv420p +faststart`):

```powershell
node .agents/skills/kline-crit-video/scripts/render_60fps.mjs --project "<project-dir>" --theme dark-neon --fps 60 --dur 15 --size 1080x1080 --workers 4
```

> Windows PowerShell 5.1 tip: Chain commands with `; if ($LASTEXITCODE -eq 0) { ... }` instead of `&&`. Use Node.js rather than any broken workspace `python.exe` stub.

### 5. Synthesize Crit SFX & Mix BGM (`-14 LUFS`)
Run [mix_audio_sfx.mjs](./scripts/mix_audio_sfx.mjs) using the exact beat timestamps from Step 1/2 (lower `--sfxVol` or omit `--crits` for calm themes like `minimal-pro` / `research-white`):

```powershell
node .agents/skills/kline-crit-video/scripts/mix_audio_sfx.mjs --video "<project-dir>/video_silent.mp4" --bgm "音频/WeNever.mp3" --out "<project-dir>/final-15s-60fps.mp4" --start 15 --dur 15 --crits "2.617,5.017,11.917,13.533" --whoosh "6.85" --ticks "3.4,9.533"
```

### 6. Mandatory Visual & Technical QA
1. Inspect every dumped QA frame in `<project-dir>/qa/` with `read_file` (intro, Crit #1, Crit #2, morph midpoint, intraday high hit, Crit #3 hit, finale hit, end hold):
   - Comet head lands dead-center inside each intraday shockwave/anchor;
   - Zero overlap between callout badges, previous badges, and price pins;
   - Crisp text contrast on both light (`research-white`, `vintage-newspaper`) and dark themes;
   - Scanline wipe has zero Daily-K/Intraday ghosting.
2. Verify final MP4 streams with `ffprobe` (`1080x1080` or target size, `60/1` fps, exact duration, stereo 44.1kHz AAC). Fix and re-render if any defect appears.
