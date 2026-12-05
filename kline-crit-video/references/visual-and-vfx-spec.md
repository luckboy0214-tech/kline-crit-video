# Visual, Motion & Crit-Hit VFX Specification (`kline-crit-video`)

> See [themes-spec.md](./themes-spec.md) for all **6 built-in theme presets** (`dark-neon`, `research-white`, `bloomberg-amber`, `cyber-glitch`, `vintage-newspaper`, `minimal-pro`) and visual reference previews in `./previews/`.

## 1. Core Dark-Neon Quant Palette (Default Theme `dark-neon`)
Derived from MotionGit `volume-price-kline-charts` defaults and extended for high-contrast 60fps impact VFX:

| Role | Hex / RGBA | Usage |
|---|---|---|
| Deep Void BG | `#070A13` | Outer stage + 36px micro dot matrix + bass-reactive radial nebula |
| Terminal Card | `#131B2E → #0D1323 → #090E1B` | Rounded `28px` glass card (`42px` outer safe margin) + `4px` top neon bar |
| Bullish / Up (A-share) | `#FF3B3B` | Up candles, breakout volume pillars, primary crit glow |
| Bearish / Down (A-share) | `#14C07A` | Down candles, iron-bottom support line & shockwave |
| Crit Gold / Accent | `#FFC23D` | MA5, VWAP average line, threshold lines, finale sheen, HUD brackets |
| Secondary Indicators | `#4CC9F0` (MA10 / intraday start), `#C77DFF` (MA20) | Smooth spline overlays |
| Typography | `#F2F6FF` (primary), `#8E9DBB` (sub), `#556382` (ticks) | CN bold sans + tabular monospace numerals |

## 2. Four-Zone Card Layout (`1080 × 1080` baseline)
1. **Header Telemetry (`y: 78–224`)**:
   - Left: Ticker pill (`SSE · 000001`), live phase pill with pulsing indicator dot, `44px` bold title, 1-line summary.
   - Right: `58px` tabular animated price counter (`Bahnschrift / DIN Alternate / Consolas`, zero horizontal jitter) + percent badge.
2. **Main Chart Viewport (`x: 84..920, y: 248..694`)**:
   - Crisp dashed reference lines (round number / prevClose / support) with right-side price axis ticks.
   - Daily K: beveled gradient candlesticks + left specular highlight edge + glowing MA5/10/20 quadratic splines + target lock HUD brackets on today's candle.
   - Intraday: multi-stop mood-gradient neon curve + soft vertical gradient area fill + golden VWAP line + glowing comet cursor with dashed crosshair + floating key-price pins.
3. **Synchronized Volume Sub-Chart (`x: 84..920, y: 742..888`)**:
   - Dashed threshold reference (`2.0T` etc.), rounded-top spring-grown bars, glowing gold-crimson highlight on volume spikes with top numeric labels.
4. **Footer Breadth + Live Equalizer (`x: 84..996, y: 924..1000`)**:
   - Left: 5 compact market breadth / turnover readouts.
   - Right: 18-bar audio-reactive spectrum driven directly by `AUDIO_ENV.rms` and `AUDIO_ENV.bass`.

## 3. Six-Layer Silky Crit-Hit (`暴击`) VFX (Anti-Judder 60/120fps Spec)
Anchor every crit directly at the exact candlestick tip or intraday turning coordinate `(cx, cy)`. Every curve MUST be C¹/C² continuous at `dt = 0` to eliminate frame-0 pops or Nyquist judder:
1. **Radial Flash**: `lighter` composite white-to-accent radial flash with `smoothstep(0, 0.035, dt)` soft onset and `0.36s` exponential tail.
2. **Dual Motion-Blurred Shockwave Rings**: 2 concentric rings staggered by `68ms`, each drawn as a wide soft aura (`3.4×` width) + razor-crisp leading core, smoothly fading in over `0.04s`.
3. **16 Radial Speed Rays**: Alternating long/short crisp motion lines with smooth onset and tapered fade-out (`0.48s`).
4. **Curved Motion-Blur Spark Ribbons**: 50–75 deterministic (`mulberry32`) sparks rendered as 3-point quadratic Bézier motion-blur trails (`t-0.034 → t-0.017 → t`) with hot white leading tips.
5. **Low-Frequency Directional Cinema Recoil + Smooth Zoom Punch**:
   - **Never** use high-frequency `sin(dt * 95..118)` shake (aliases near Nyquist at 60fps and feels like dropped frames) or instant `Math.exp(-dt)` zoom steps or full-canvas integer-snapped RGB copies.
   - Use **low-frequency directional spring recoil (`ω = 22–29 rad/s`)** multiplied by `(1 - exp(-42·dt)) * exp(-6.8·dt)` along the market force vector, plus `smoothImpulse(dt, 0.055, 0.32)` zoom punch and 5-tap Gaussian-smoothed `AUDIO_ENV`.
   - Use fast additive halos + vertical launch motion-blur smear instead of heavy per-candle `shadowBlur` in hot loops, and expose `window.renderTime(tSec)` for sub-frame native 60/120/144Hz live preview.
6. **Kinetic Metallic-Sheen Callout Badge**:
   - Spring-popped tilted plate with **opaque dark fill (`rgba(15,22,39,0.99)`)** + accent border + left accent bar + sweeping diagonal specular highlight (`0.08s–0.75s`).
   - Always pass explicit `holdDur` and `fadeDur` so consecutive badges exit completely before the next badge enters, and position clear of high/low price pins.

## 4. C¹ Continuous-Velocity Hermite Intraday Timing Formula
Never use `easeInOutCubic` piecewise between intraday anchors (velocity drops to `0` at every midpoint, causing the comet cursor to visibly stall at explosions). Always use **cubic Hermite interpolation** (`hermite(s, p0, p1, m0, m1)`) with matching non-zero tangents through `T_INTRA_HIGH` and `T_CRIT3` so the comet glides fluidly through every impact!

## 5. Clean Scanline Morph Wipe
During `T_MORPH_START → T_MORPH_END`, compute `wipeX` across the chart viewport and strictly clip:
- Daily K layer: `ctx.rect(wipeX, y0, W - wipeX, h)`
- Intraday layer: `ctx.rect(CARD.x, y0, Math.max(0, wipeX - CARD.x), h)`
- Draw a glowing gold-white vertical beam centered at `wipeX` so the transition feels razor-sharp with zero ghosting.
