# LESSONS.md — rules learned from real feedback

Read before every new diagram. Append after every delivery: date · feedback (user's words) · rule ·
where it is enforced now. Never delete; mark superseded lines with ~~strike~~ and a pointer.

## 2026-12-02 · Team AI workflow slide for an executive audience (first project)

| # | feedback | rule | enforced in |
|---|---|---|---|
| 1 | 「極限模仿並挑出缺點改善」(reference: terminal agent-tree video) | Borrow the reference's grammar, fix its flaws (focus, flow direction, honest numbers, payoff, aspect) | docs/design-rules.md |
| 2 | 「我會預設循環播放，所以最後那行字應該要出現在畫面上」 | The key message is permanent, never only in the end card | engine: `title` always shown, emphasised at end |
| 3 | 「那句話直接取代標題」 | The title is a claim, not a topic label | AGENTS.md step 5, design-rules |
| 4 | 「機構名稱等小字都可以拿掉」 | No kicker / org-name small print; the deck already carries the logo | engine has no kicker field |
| 5 | 「我會講成是團隊公版流程」 | Ask how the content will be framed (team standard vs one team's status) and remove team-specific names accordingly | AGENTS.md step 2 |
| 6 | 「背景也應該要適配原簡報」 | Inside a deck, use the deck's own background + safe area for logo / page number; light theme | tools/deck_bg.py, `canvas.safe`, embed_pptx keeps the page-number field |
| 7 | 「整體速度可以再加快一些」 | Default loop ≈ 24 s for 8 stations (`timing.speed` 0.7); executives skim | example spec, PROMPT.md rule 8 |
| 8 | 「現行由核轉提供或類似的字眼全都拿掉」 | Drop vendor / supplier provenance notes from on-screen text unless asked; they date quickly and invite side questions | design-rules › Strip small print |
| 9 | 「怎麼設定循環播放」 | Pre-set autoplay + loop in the pptx and always tell the user where the switch is (Playback → Loop until Stopped, Start: Automatically) | embed_pptx.py, AGENTS.md step 8 |
| 10 | (QA) footer text "→ CR-report.md" cut off on narrow cards | Compact status text on cards < 340 px; check.py flags any cut-off | engine `compact`, check.py |
| 11 | (QA) portrait title split mid-phrase (人負責 / 把關) | Titles wrap only at punctuation | engine title chunking |
| 12 | (QA) square canvas overflowed | Auto-fit: hide unspecified `show.log` → unspecified `show.panel` / `show.counters` → narrower cards → scale. Legacy visibility settings remain in effect. | engine `create()` |
