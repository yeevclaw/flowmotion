# Design rules — the visual grammar

These rules come from analysing a viral "agent tree" terminal video (Claude Code subagents, 2026-12)
and from one round of executive-deck feedback. They are what makes the diagram persuasive, not
decoration. The engine already implements them; keep them when you change anything.

## What to imitate (the reference's strengths)

1. **Terminal / console register** — monospace type, dashed box outlines, bracketed status
   (`[ ▸ running 48% ]`, `[ ✓ pass ]`, `[ ✗ 退回 ]`). It reads as "a system that is running", not a
   drawing of one. Works on light backgrounds too.
2. **Colour = role** — one colour per actor (AI / human / input / system) with a legend.
3. **An "on call" side panel** — a list of the people or checks that intervene; the row lights up at
   the moment it is triggered. It makes governance visible.
4. **Status changes over time** — idle → running → pass / fail → pass again.
5. **A scrolling session log** with timestamps and coloured actors — the evidence trail.
6. **Live counters** and an optional title bar with a running `T+` clock.

## What was wrong with it, and the fix (keep these fixes)

| flaw in the reference | fix in FlowMotion |
|---|---|
| Portrait 9:16, tiny dense text — unreadable on a projector | Any canvas; text ≥ 18 px at 1080 short side; layout adapts to ratio |
| No focal point — everything moves at once | Only the active station is bright, idle stations dim; a NOW pill names the current chapter |
| Static connectors — direction of flow is invisible | A token travels each connector carrying the artifact's name (spec v1 → spec v2 → CR-report.md) |
| Vanity numbers (forks 1,566, 0.85 sharp) | Counters only from the process itself, labelled 示意 unless real |
| Failures hidden in the log | Failures are the main beat: a red / lavender loop is drawn and travelled, the card turns red, the panel row shows ✗ |
| No payoff at the end | End hold: all stations lit, finale log line, title emphasised |
| One-off 25 s video | Deterministic `render(t)`: loop forever, scrub, export at any size |

## Persuasion rules for an executive audience

- **The title is the message**, a sentence, permanently on screen (decks loop; people look up at
  random). Not a topic label ("Team AI workflow") — a claim ("AI 負責產出，人負責把關，問題一定回流。").
- **Show standardisation**: every station has a fixed owner (role) and fixed tools (chips).
- **Show that it is workable**: the scenario hits at least one failure that is caught and fixed
  before shipping. A run with no failure looks staged.
- **Show governance**: human gates in the panel; AI produces, people sign off.
- **Be honest**: scenario runs and their counters are labelled illustrative (示意). Replace with
  real numbers when the user has them — real data beats any animation.
- **Strip small print**: kicker lines, department names, vendor notes ("現行由○○提供") clutter
  the screen and may be wrong for a wider audience — ask, and default to leaving them out.
- **Pace**: total loop 18–28 s; the longest dwell is the real bottleneck; rework visits are faster.

## Fitting into a deck

- Use the deck's own background (`tools/deck_bg.py`) and set `canvas.safe` to clear the logo and
  page number; keep the page number as a live PowerPoint field on top (`embed_pptx.py` does it).
- Light theme: AI headers in the deck's accent colour, human headers neutral grey, as in the
  original static slide — the animated slide should look like the same deck, moving.
- Keep the original static slide as a backup (for printing / PDF) unless told to replace it.

## Analysing a new reference

1. Get frames: open the post in a browser and pause the video at 0/20/40/60/80/100 %, or
   `yt-dlp URL` then `ffmpeg -i v.mp4 -vf fps=1/4 frame_%02d.png`.
2. Write down: layout grammar, node shapes, connector style, colour roles, type, what moves, how
   time is shown, how state is shown, how it ends.
3. List ≥ 5 flaws (readability at the target size, focal point, data honesty, payoff, aspect).
4. Map every strength and fix to spec fields or, if impossible, to an engine change
   (then document it here and in CHANGELOG.md).

## Do not

- No logos, characters or trade dress of other companies; the reference's *grammar* is borrowed,
  never its branding.
- No blinking faster than 3 times per second; no scene shorter than 1 s.
- No decorative motion that does not carry meaning.
