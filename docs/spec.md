# Spec reference

A spec is one JSON file. Only `title`, `stations` and `route` are required; everything else has a
sensible default. Copy `examples/_template/spec.json` to start.

## Text markup

Any visible text field accepts `[[key:text]]` to colour a phrase. `key` is a role (`ai`, `human`,
`input`, `system`, custom), a loop kind (`review`, `bug`) or a theme token (`ok`, `bad`, `run`).
Example: `"AI 負責產出，[[human:人負責把關]]，[[bug:問題一定回流]]。"`
Titles wrap only at punctuation (，。、！？), so phrases are never split.

## Top level

| field | type | default | meaning |
|---|---|---|---|
| `name` | string | | page title in the browser tab |
| `title` | string | **required** | the one key message, shown the whole time, emphasised at the end |
| `facts` | string | | one line next to the NOW pill (scope facts, "示意 run") |
| `canvas` | object | `{width:1920,height:1080}` | output pixels, any ratio. `safe:{top,right,bottom,left}` = zones nothing may enter (logo, page number, platform UI) |
| `theme` | object | `{base:"light"}` | `base`: `light` / `dark`; `bgImage`: image path or data URI; see Theme and palette below |
| `roles` | object | ai, human, input, system | per role: `label` (card tag), `legend`, `color` (lines, text), `head` (card header fill), `headInk`, `tagInk`, `fill` (progress) |
| `loopKinds` | object | review, bug | per kind: `color`, `label` (legend) |
| `stations` | array | **required** | the steps, in process order |
| `loops` | array | | back-edges `{from, to, kind, label}`; `from` must come after `to` |
| `route` | array | **required** | the scenario: ordered visits that drive the animation |
| `finale` | object | | `{chapter, log, status}` shown when the run ends |
| `panel` | object | | side panel watching some stations (e.g. human gates) |
| `counters` | array | | live numbers in a summary panel |
| `countersTitle` | string | `本次 run · 示意` | |
| `layout` | object | auto | see Layout |
| `timing` | object | | see Timing |
| `chrome` | object | | `{title}` adds a terminal title bar with a live `T+12.3s` timer |
| `nowLabel`, `progressLabel`, `logTitle` | string | `NOW`, `進度`, `SESSION LOG` | |

## stations[]

```json
{ "id": "review", "name": "Spec-reviewer", "role": "human", "tag": "人工 · 審閱重點",
  "logName": "spec-reviewer", "failText": "Review 不通過", "no": "03",
  "lines": ["check:技術可行性", "check:需求覆蓋完整"] }
```

`lines` — each entry is one row of the card body: a string, or an array of parts on one row.
Part prefixes:

| prefix | looks | animates |
|---|---|---|
| `chip:Label` | outlined tag | fills while the station runs (tools, skills) |
| `chip:Label\|NEW` | tag + badge | as above, badge after it |
| `check:Label` | `▸ Label` | ticks ✓ in order during a visit; on a failed visit `failCheck` (default last) gets ✗ |
| `todo:Label` | `◌ Label` amber | static: planned / not yet |
| `dim:Label` | grey | static |
| `badge:Label` | badge | static |
| `text:Label` or plain | normal | static |

Keep cards to 1–3 rows and ~14 CJK characters per row at 16:9 with 4 cards per row; `check.py`
reports anything cut off.

## route[] — the scenario

```json
{ "at": "review", "dur": 2.0, "result": "fail", "failCheck": 1, "out": "退回",
  "carry": "spec v1", "chapter": "③ 人工審閱 Spec", "chapterColor": "human",
  "log": "需求覆蓋不完整", "status": "✗ 退回",
  "logs": [{ "at": 0.5, "msg": "審閱中…", "status": "▸ 進行中", "tone": "run" }] }
```

| field | meaning |
|---|---|
| `at` | station id. Consecutive visits must be the next station, or go back along a declared loop |
| `dur` | seconds the station works (before `timing.speed`). Make the real bottleneck the longest |
| `result` | `pass` (default) or `fail` (the next visit must go back along a loop) |
| `out` | artifact produced, shown in the card footer and carried on the next connector |
| `carry` | label on the token travelling *into* this station (defaults to the previous `out`) |
| `chapter` | text of the NOW pill from this visit on |
| `log` / `status` | session-log line when the visit ends (status default ✓ 完成 / ✗ 退回) |
| `logs` | extra log lines during the visit, `at` = 0..1 of the visit |
| `edgeDur` | override the travel time into this station |

## panel

```json
"panel": { "title": "人工把關 · on call", "color": "human", "subtitle": "AI 產出，人在關鍵點簽核",
  "rows": [{ "station": "review", "title": "Spec 審閱", "note": "技術可行性 · 需求覆蓋完整" }],
  "footer": ["退回路徑", "Spec · Code · Test"] }
```
Each row lights up (◆) while its station runs, then shows ✓ / ✗.

## counters[]

`{ "label": "…", "type": "stationsDone" | "visits" | "fails" | "static", "roles": ["ai"], "stations": ["id"], "value": "…", "color": "ai" }`
— `visits` counts finished visits (optionally filtered by roles / stations); `fails` counts failed visits.
Counters describe the scenario run, not real performance: keep the "示意" title unless the numbers are real.

## layout

| field | default | meaning |
|---|---|---|
| `perRow` | auto | stations per row (auto keeps cards ≥ `minCardWidth`) |
| `minCardWidth` | 260 | |
| `gap` | 57 | horizontal gap between cards |
| `margin` | 56 | outer margin |
| `panelWidth` | 20 % of width | side panels in landscape |
| `show` | all true | independent booleans `panel`, `counters`, `log` |
| `panels` | true | legacy fallback for both `show.panel` and `show.counters` |
| `log` | true | legacy fallback for `show.log`; log needs room for ≥ 3 rows |
| `titleSize` | 54 / 50 | px at 1080 short side |
| `autoFit` | true | if content does not fit: hide eligible `show.log` → hide eligible `show.panel` and `show.counters` → narrower cards → scale down |
| `centerLastRow` | false | centre a short last row |

An explicit `show` key takes precedence over its alias. Both aliases require booleans and retain
the 1.0 layout when used on their own. When both right-side blocks are disabled and either
`show.panel` or `show.counters` is explicitly false, the flow uses the reclaimed width for wider
cards. With `show.log: false`, the engine centres the flow and increases card height when space allows.

Auto-fit can hide blocks whose visibility was left implicit through both `show` and the aliases.
With `show` keys present, auto-fit notes use `panel`, `counters` and `log`. Legacy layouts retain
the original `panels` and `log` notes.

Layout rules the engine applies: landscape (ratio ≥ 1.3) puts panels in a right column and the log
under the flow; portrait/square stacks panels and log under the flow. Rows wrap left-to-right with a
connector from the end of one row to the start of the next. Loops inside the first/middle rows run
above the row, loops in the last row run below it, loops across rows use a channel on the left.

## timing

| field | default | meaning |
|---|---|---|
| `speed` | 1 | multiplies every `dur` (0.7 = 30 % faster) |
| `intro` | 0.8 | seconds before the first station |
| `edge` / `wrapEdge` / `loopEdge` | 0.45 / 0.9 / 0.9 | travel times |
| `hold` | 3.6 | end state hold before the loop restarts |
| `fade` | 0.5 | fade out/in at the loop seam |

## Theme and palette

| field | default | meaning |
|---|---|---|
| `theme.base` | `light` | `light` or `dark`, available with every palette |
| `theme.palette` | `color` | `color` (一般), `mono` (黑白灰), or `tonal` (單一色調深淺) |
| `theme.hue` | `navy`（單一色調） | 預設色英文名稱（不分大小寫）、中文標籤或十六進位色碼（`#RRGGBB`，也接受既有的 `#RGB`）；非單一色調時引擎會忽略 hue，但 `build.py` 和 `check.py` 仍會驗證明寫的 hue |
| `theme.bgImage` | | background image. Mono converts it to greyscale, and tonal uses its luminosity with the theme tint |

Mono and tonal use shade, solid/dashed strokes, and two line weights to distinguish roles.
Idle cards fade as in color, and the active card gains 1 px of border width. Review return wires
are dashed and bug return wires are dotted, with a thicker bug highlight during and after travel.
Pass, rework, and running text use distinct shades, and title phrases marked `[[bug:…]]` are underlined.
Tonal derives role shades and surface tints from the hue (preset name or hex). Role overrides apply after
derivation. Mono renders an explicit role colour in its grey equivalent using a stage-wide
grayscale filter. The performance impact of the filter has yet to be measured.
Custom theme tokens and role colours may affect contrast.

| 名稱 | 中文 | Hex | 適合場合 |
|---|---|---|---|
| `navy` | 深藍 | `#1F3A5F` | 金融、正式簡報 |
| `green` | 墨綠 | `#2E6B4F` | 成長、ESG |
| `wine` | 酒紅 | `#8B1E3F` | 葡萄酒、精品 |
| `slate` | 石板灰藍 | `#4A5A6A` | 科技、中性視覺 |
| `amber` | 琥珀 | `#A0612A` | 溫暖、活力 |
| `purple` | 紫 | `#5B4B9A` | 創新、新構想 |

### 建置前先問使用者兩題

1. 色調想用一般、黑白灰，還是單一色調深淺？
2. 右側檢核面板、右側計數器、底部紀錄各要顯示嗎？每項分別回答是或否。

使用者選擇單一色調深淺後，AI 先依內容或場合推薦 2–3 個預設色，每色附一行理由。金融或正式場合可選深藍，成長或 ESG 可選墨綠，創新可選紫，葡萄酒或精品可選酒紅，中性或科技可選石板灰藍，溫暖或活力可選琥珀。若使用者全數婉拒，再請對方提供任意顏色（色碼或文字描述），並轉為 `#RRGGBB`。選了單一色調深淺但未回覆基準色時，預設用深藍 `#1F3A5F`。規格使用 `theme.palette: "tonal"`，並可在 `theme.hue` 填入預設色名稱或色碼。

未回答的選項採用預設值。色調為一般（`color`），三個區塊皆顯示。只在 `layout.show` 寫入使用者明確要求關閉的項目（`false`）。明寫 `true` 會停用該區塊的自動隱藏。

### Theme tokens

`bg card ink dim faint line line2 wire panel pill labelBg stripIdle shadow bar run todo ok bad badge tokInk titleGlow grid idleOpacity font`
— see `THEMES` in `engine/flowmotion.js` for the light and dark values.
