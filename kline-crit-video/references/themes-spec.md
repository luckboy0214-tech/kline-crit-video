# Theme Presets Specification (`kline-crit-video`)

`kline-crit-video` ships with **6 built-in themes** selectable via `THEME_ID` in `index.html` or `?theme=<id>` / `--theme <id>` in `render_60fps.mjs`.

## Theme Catalog

| Theme ID | Chinese Name | Visual Identity | VFX / Motion Level | SFX Recommendation |
|---|---|---|---|---|
| `dark-neon` *(default)* | 暗黑霓虹量化暴击风 | Deep void `#070A13`, glass terminal card, neon red/green/gold, 18-bar equalizer | Full 6-layer crit VFX + low-freq cinema recoil | Full BGM + crits + whoosh + ticks |
| `research-white` | 白底极简投研研报风 | Warm alabaster `#F3F5F8`, pure white sheet, `#0F294A` navy top bar, matte candles, editorial callout cards | Restrained soft pulse + smooth slide-in badges, **zero shake** | Clean BGM + gentle ticks only (or low sfxVol `0.28`) |
| `bloomberg-amber` | 彭博黑橙终端风 | Pure `#000000` obsidian, `#FF9900` top `GP <GO>` bar, sharp `1px` panes, zero-radius candles, `F1–F5` keys | Crisp amber terminal alert box + tight micro-recoil + subtle amber ring | Crisp terminal ticks + tight crits (`sfxVol 0.42`) |
| `cyber-glitch` | 赛博霓虹故障风 | Midnight violet `#070212`, perspective synthwave grid, chamfered cyan/magenta HUD, RGB-split text, CRT scanlines | High-intensity dual neon shockwave + glitch slice bars + RGB candle ghosting + full recoil | Full BGM + high-punch crits + whoosh + ticks |
| `vintage-newspaper` | 复古金融报纸风 | FT salmon-parchment `#F2E5D3`, cached procedural newsprint grain, double ink border, serif masthead, red rubber-stamp callouts | Ink-stamp pop callouts + subtle ink ring + tiny stamp thud | Warm BGM + low-pitch thump ticks (`sfxVol 0.38`) |
| `minimal-pro` | 极简无特效专业复盘风 | Matte TradingView Pro dark `#0D1117`/`#131820`, zero glow, zero particles, zero shake, S/R bands, calm pill tags | **Zero VFX / zero shake** — pure smooth C¹ chart & intraday glide | Clean BGM only or whisper-quiet ticks (`sfxVol 0.15`) |

## Reference Previews (`references/previews/`)
- [01_research_white.png](./previews/01_research_white.png)
- [02_bloomberg_amber.png](./previews/02_bloomberg_amber.png)
- [03_cyber_glitch.png](./previews/03_cyber_glitch.png)
- [04_vintage_newspaper.png](./previews/04_vintage_newspaper.png)
- [05_minimal_pro.png](./previews/05_minimal_pro.png)

## Theme Engineering Invariants
1. **Cached Procedural Textures**: For `vintage-newspaper` (paper grain) and `cyber-glitch` (CRT scanlines), pre-render the texture once onto an offscreen canvas at startup so 60fps rendering remains fast with zero per-frame PRNG overhead.
2. **High-Contrast Legibility**: Light themes (`research-white`, `vintage-newspaper`) must use dark ink text (`#0F172A` / `#1F1A17`) and light/parchment callout plates — never white text on white background, and avoid `globalCompositeOperation = 'lighter'` white washes on light paper (use `source-over` or subtle `multiply` accents instead).
3. **Zero Badge Overlap Across All 6 Themes**: Every theme honors the exact same `holdDur` / `fadeDur` exit windows and safe pin coordinates.
4. **C¹ Continuous-Velocity Intraday Motion**: Every theme shares the exact same Hermite `intraProgress` timing curve and strict `ctx.clip()` scanline morph so transitions remain silky regardless of theme.
