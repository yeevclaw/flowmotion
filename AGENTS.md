# AGENTS.md — FlowMotion

Instructions for any coding agent asked to
make an **animated process / workflow diagram** ("動態流程圖") from this toolkit.
Humans: see README.md.

## What this repo is

A data-driven engine. You write **one JSON spec** describing the process; the engine lays it out for
any canvas size and animates it deterministically (`render(t)`), so it can be played live in a
browser, rendered frame-exact to MP4/GIF, and embedded into PowerPoint as a looping video slide.

```
engine/flowmotion.js   layout + animation engine (no dependencies)
engine/flowmotion.css  styles (colours come from the theme)
engine/template.html   page shell with play/pause/scrub
tools/build.py         spec.json  → self-contained page.html   (--size, --theme, --bg)
tools/check.py         page.html  → QA report + contact sheet    (exit 1 if issues)
tools/render.py        page.html  → .mp4 / .webm / .gif / poster / stills
tools/embed_pptx.py    deck.pptx + video → deck with an autoplay, looping video slide
tools/deck_bg.py       deck.pptx  → the deck's own slide background as an image
docs/spec.md           every spec field          ← read before writing a spec
docs/design-rules.md   the visual grammar        ← read before designing
LESSONS.md             rules learned from real feedback ← read every time, append after delivery
examples/              working specs (copy one to start)
```

Setup once: `pip install -r requirements.txt && python -m playwright install chromium` and have
`ffmpeg` on PATH (LibreOffice only for `deck_bg.py`).

## 建置前先問使用者兩題

1. 色調想用一般、黑白灰，還是單一色調深淺？
2. 右側檢核面板、右側計數器、底部紀錄各要顯示嗎？每項分別回答是或否。

使用者選擇單一色調深淺後，AI 先依內容或場合推薦 2–3 個預設色，每色附一行理由。金融或正式場合可選深藍，成長或 ESG 可選墨綠，創新可選紫，葡萄酒或精品可選酒紅，中性或科技可選石板灰藍，溫暖或活力可選琥珀。若使用者全數婉拒，再請對方提供任意顏色（色碼或文字描述），並轉為 `#RRGGBB`。選了單一色調深淺但未回覆基準色時，預設用深藍 `#1F3A5F`。規格使用 `theme.palette: "tonal"`，並可在 `theme.hue` 填入預設色名稱或色碼。

未回答的選項採用預設值。色調為一般（`color`），三個區塊皆顯示。只在 `layout.show` 寫入使用者明確要求關閉的項目（`false`）。明寫 `true` 會停用該區塊的自動隱藏。

## Procedure (follow in order)

1. **Read** `LESSONS.md`, `docs/design-rules.md`, `docs/spec.md`, and the closest example in `examples/`.
2. **Gather the process from the user's material** (slide, doc, notes). Do not invent steps.
   Classify each step: `role` = who does it (`ai`, `human`, `input`, `system`, or a custom role);
   checks = what a reviewer verifies; loops = where work is sent back (review fail, bug).
   Use the user's own words for names, skills and tools.
3. **If the user gives a visual reference** (video, post, screenshot): follow
   `docs/design-rules.md › Analysing a reference` — capture frames, list what to imitate, list
   at least 5 flaws and how you fix each. Tell the user this analysis in 5–10 lines before building.
4. **Decide the output** with the user's words: canvas size (16:9 slide 1920×1080, 9:16 phone
   1080×1920, 1:1 1080×1080, 4K 3840×2160 — any size works), theme (`light` to sit inside a
   light deck, `dark` terminal look), where it goes (deck, web page, video file, chat GIF).
5. **Write the spec** using the palette and visibility choices above (`examples/<project>/spec.json`). Write a *scenario run* (`route`) that walks
   every station in order and exercises at least one loop: catching a problem is the most
   persuasive beat. Label invented scenarios as illustrative on screen (e.g. `facts: "示意 run · …"`,
   counters title "本次 run · 示意"). Never present made-up numbers as measured results.
6. **Build and QA until green:**
   ```
   python tools/build.py examples/<p>/spec.json -o out/page.html [--size WxH] [--bg bg.png]
   python tools/check.py out/page.html --sheet out/sheet.png
   ```
   Fix every `[overflow]`, `[overlap]`, `[bounds]`, `[safe-area]`, `[layout]` issue by editing the
   spec (shorter labels, fewer lines per card, `layout.perRow`, bigger canvas). `note: auto-fit
   applied` means the engine adjusted visibility (`show.log`, `show.panel`, `show.counters`), narrowed cards, or scaled down to fit — acceptable for small
   canvases, otherwise simplify. If you can read images, open the sheet and look at it.
7. **Render:** `python tools/render.py out/page.html --mp4 out/flow.mp4 --poster out/poster.png`
   (`--gif` for chat apps, `--webm` for web).
8. **Deliver:**
   - Deck: `python tools/deck_bg.py deck.pptx -o bg.png` → rebuild with `--bg bg.png` and a
     `canvas.safe.bottom` that clears the logo/page number → render → `python tools/embed_pptx.py
     deck.pptx out/flow.mp4 --poster out/poster.png --like N -o deck_new.pptx` (keeps the original
     slide unless `--replace`).
   - Web: the built `page.html` is self-contained (play/pause, ←/→, space).
   - Tell the user: what is illustrative, how to loop in PowerPoint (Playback → Loop until Stopped,
     Start Automatically — already pre-set), and one next step.
9. **Learn:** after the user's feedback, append to `LESSONS.md` (date · feedback · rule · where it
   is now enforced). If a rule is general, encode it in the engine, `check.py` or the docs, and add
   a line to `CHANGELOG.md`. Never delete a lesson; mark it superseded instead.

## Hard rules

- Everything on screen comes from the user's material or is clearly labelled illustrative.
- Minimum text size 18 px at 1080 short side; the engine's defaults already respect it — do not
  shrink fonts to make things fit; cut words instead.
- The one key message must be readable at *every* moment of the loop (it is the `title`), because
  decks are set to loop and people look up at random times.
- One focal point at a time: only the active station is bright; do not add simultaneous motion.
- Do not edit `engine/` for a single project's look; use spec fields. Change the engine only for
  improvements that every future diagram should get (then update docs + CHANGELOG).
- Keep the user's files: write results next to them, never overwrite their deck.
