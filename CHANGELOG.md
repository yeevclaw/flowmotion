# Changelog

## 1.1.0（未發布）

- 單一色調新增六種基準色；省略 hue 時預設深藍（`#1F3A5F`），hue 接受預設色英文名稱、中文標籤或色碼，建置前由 AI 依場合推薦。
- 黑白灰與單一色調深淺配色加強執行中卡片的焦點，以線型區分退回路徑，並以明度及底線標示狀態與標題重點。
- 新增一般、黑白灰與單一色調深淺配色，皆支援淺色及深色底。
- 檢核面板、計數器與紀錄可各自開關，舊欄位 `layout.panels` 與 `layout.log` 保留 1.0 的排版與自動適配。右欄加寬與紀錄關閉後的垂直置中、卡片增高由 `layout.show` 啟用。
- 建置與檢查工具驗證配色及顯示欄位，包括舊版布林欄位，並補上建置前的兩個確認問題與配色範例。

## 1.0.0 — 2026-12-04
- First packaged release, generalised from the 2026-12-02 team AI-workflow slide.
- Engine: spec-driven layout for any canvas (virtual 1080 short side, device-scale rendering),
  rows with wrap connectors, loops above/below/cross-row, side panel, counters, session log,
  NOW chapters, travelling artifact token, end emphasis, light/dark themes, deck background,
  safe areas, auto-fit, punctuation-aware title wrapping, compact footers, built-in QA (`FM.qa()`).
- Tools: build, check (issues + contact sheet, exit code), render (mp4/webm/gif/poster/stills,
  frame-exact), embed_pptx (autoplay + loop, keeps page-number field, optional replace),
  deck_bg (deck background via LibreOffice).
- Docs: AGENTS.md (agents), PROMPT.md (chat-only models), spec reference, design rules, lessons.
