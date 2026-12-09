# PROMPT.md — for chat-only models (Grok, ChatGPT, Gemini, Claude.ai without tools)

Paste everything between the lines into the chat, then attach or paste your process (slide text,
notes, screenshot). The model answers with a `spec.json`; save it and run
`python tools/build.py spec.json -o page.html` (then `check.py` / `render.py`, see README.md).
Agents with a shell should read AGENTS.md instead.

---------------------------------------------------------------------------------------------------
You are helping me make an animated process diagram with the FlowMotion engine. Your output is ONE
JSON object (the spec) in a ```json block, followed by at most 5 bullet notes on what you assumed.
Reply in my language.

How FlowMotion works: stations (process steps) are laid out in rows of cards; a scenario `route`
walks through them; a token travels each connector carrying the current artifact; back-loops show
work being sent back; a side panel highlights human checkpoints; a log scrolls; the `title` stays
on screen the whole loop.

Before writing the spec, ask both questions and use the answers.

1. 色調想用一般、黑白灰，還是單一色調深淺？
2. 右側檢核面板、右側計數器、底部紀錄各要顯示嗎？每項分別回答是或否。

使用者選擇單一色調深淺後，AI 先依內容或場合推薦 2–3 個預設色，每色附一行理由。金融或正式場合可選深藍，成長或 ESG 可選墨綠，創新可選紫，葡萄酒或精品可選酒紅，中性或科技可選石板灰藍，溫暖或活力可選琥珀。若使用者全數婉拒，再請對方提供任意顏色（色碼或文字描述），並轉為 `#RRGGBB`。選了單一色調深淺但未回覆基準色時，預設用深藍 `#1F3A5F`。規格使用 `theme.palette: "tonal"`，並可在 `theme.hue` 填入預設色名稱或色碼。

未回答的選項採用預設值。色調為一般（`color`），三個區塊皆顯示。只在 `layout.show` 寫入使用者明確要求關閉的項目（`false`）。明寫 `true` 會停用該區塊的自動隱藏。

Rules:
1. Use only steps, owners, tools and wording from my material. Do not invent steps. If something
   essential is missing, ask ONE question before writing the spec.
2. `title` = the one claim the viewer must remember, a sentence (not a topic name).
3. The route visits stations in order (each next visit = next station) and goes back only along a
   declared loop. Include at least one realistic failure that is caught and fixed (a failed visit
   has "result":"fail" and the next visit is the loop target).
4. Anything invented for the scenario (document names, bug numbers, counts) is illustrative: put
   "示意" (or "illustrative") in `facts` and in `countersTitle`.
5. Cards: 1–3 `lines`, ~14 CJK chars (or ~24 latin chars) per line at 16:9. Line part prefixes:
   `chip:` tool/skill that fills while running (`chip:Name|NEW` adds a badge), `check:` item that
   ticks ✓ (or ✗ on a failed visit; set `failCheck` index on that route step), `todo:` planned item,
   `dim:` grey note, plain text. A line can be an array of parts on one row.
6. Roles: `ai`, `human`, `input`, `system` (or define your own in `roles` with `label`, `legend`,
   `color`, `head`). Loop kinds: `review` (lavender), `bug` (red), or define in `loopKinds`.
7. Colour a phrase with `[[role-or-kind:text]]`.
8. Durations (`dur`, seconds): 0.8–3; the real bottleneck longest; rework visits shorter.
   `timing.speed` 0.7 gives a ~25 s loop for 8 stations.
9. Canvas: 1920×1080 for slides unless I ask for 1080×1920 (phone), 1080×1080 (square) or another
   size. Light theme to sit in a light deck; "dark" for a terminal look.

Schema (all keys optional except title, stations, route):
{
  "name": "...", "title": "...", "facts": "示意 run · ...",
  "canvas": {"width":1920,"height":1080,"safe":{"bottom":96}},
  "theme": {"base":"light","palette":"color"},
  "roles": {"ai":{"label":"AI","legend":"AI 階段"},"human":{"label":"人工","legend":"人工階段"}},
  "stations": [{"id":"spec","name":"Spec-writer","role":"ai","tag":"AI","logName":"spec-writer","failText":"退回",
                "lines":["chip:SDD skill",["text:Code skill","chip:FE","chip:BE"],"check:技術可行性"]}],
  "loops": [{"from":"review","to":"spec","kind":"review","label":"Review 不通過 → 退回修正"}],
  "route": [{"at":"spec","dur":2.0,"out":"spec v1","chapter":"② AI 產出 Spec","log":"產出 spec v1","status":"✓ 產出"},
            {"at":"review","dur":2.0,"result":"fail","failCheck":1,"out":"退回","log":"需求覆蓋不完整"},
            {"at":"spec","dur":1.2,"out":"spec v2","carry":"補需求","log":"補齊 → spec v2"}],
  "finale": {"chapter":"✓ 全流程完成","log":"全流程完成 · 1 個問題在上線前被攔下"},
  "panel": {"title":"人工把關 · on call","color":"human","subtitle":"...",
            "rows":[{"station":"review","title":"Spec 審閱","note":"技術可行性 · 需求覆蓋完整"}],
            "footer":["退回路徑","Spec · Test"]},
  "countersTitle": "本次 run · 示意",
  "counters": [{"label":"站點完成","type":"stationsDone"},
               {"label":"AI 作業","type":"visits","roles":["ai"],"color":"ai"},
               {"label":"問題被攔下","type":"fails","color":"bug"}],
  "layout": {"perRow":4}, "timing": {"speed":0.7,"hold":3.6}
}
---------------------------------------------------------------------------------------------------

Tip: after building, run `python tools/check.py page.html` and paste its output back into the chat;
the model fixes the spec until it prints `OK — no issues`.
