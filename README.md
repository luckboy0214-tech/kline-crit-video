# kline-crit-video

暗黑量化风 **K 线突破 + 当日分时** 短视频生成 Skill：60fps 确定性帧引擎、6 套主题、卡点暴击 VFX、程序化拟音、响度标准化与自动质检。

## 能力

| 项 | 说明 |
|---|---|
| 画幅 | 1080×1080（可改 1080×1920 / 1920×1080） |
| 帧率 | 60fps，900 帧 = 15.000s |
| 主题 | `dark-neon` / `research-white` / `bloomberg-amber` / `cyber-glitch` / `vintage-newspaper` / `minimal-pro` |
| 数据 | 真实 OHLC + 分时锚点，不编造 |
| 音效 | 暴击重音 / 转场 whoosh / 滴答，程序合成，`-14 LUFS` |

## 目录

```
SKILL.md                     主说明：输入、6 步工作流、动效不变量、质检
references/themes-spec.md    6 套主题的色板与排版
references/visual-and-vfx-spec.md   四区版式 + 六层暴击 VFX
references/previews/         各主题效果预览图
resources/template-index.html   单文件帧引擎（改 DEFAULT_THEME / META / DAILY / INTRA_ANCHORS / T_*）
scripts/extract_beats.mjs    选段 + 60fps 包络 + 鼓点
scripts/render_60fps.mjs     4 workers 并发渲染（libx264 CRF16）
scripts/mix_audio_sfx.mjs    拟音 + BGM 混音 + loudnorm
```

## 用法

```powershell
# 1. 抽鼓点
node scripts/extract_beats.mjs --input bgm.mp3 --out-dir <project> --dur 15 --fps 60

# 2. 复制模板，改数据块与卡点
copy resources/template-index.html <project>/index.html

# 3. 渲染
node scripts/render_60fps.mjs --project <project> --theme bloomberg-amber --fps 60 --dur 15 --size 1080x1080 --workers 4

# 4. 混音
node scripts/mix_audio_sfx.mjs --video <project>/video_silent.mp4 --bgm bgm.mp3 --out <project>/final.mp4 --start 101 --dur 15 --crits "4.1,11.0,13.9" --whoosh "0.25"
```

## 依赖

Node.js 22+、FFmpeg/ffprobe 在 PATH、本地 Chrome/Edge（或 `MOTION_BROWSER` 指定路径）、workspace 里的 `playwright-core`。

## 许可

模板与脚本由作者（本仓库所有者）制作。`references/previews/` 截图来自自制成片。

> 使用真实行情时请遵守数据源条款；成片请自带「非投资建议」提示。
