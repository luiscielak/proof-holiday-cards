# Holiday Cards: prototype

Built by `/ui-proto framework:"single static HTML file" data:"mock" theming:"light"`. The deployed app is built from this prototype.

## Setup
```bash
cd app
python3 -m http.server 8737
```
Open http://127.0.0.1:8737. No install, no build step, no network calls after load.

## Files
| File | Job |
|---|---|
| index.html | Page structure, labels, ARIA |
| styles.css | Hi-fi theme from design/ui-design/theme.md |
| rules.js | The six written rules, the seeded PRNG (cyrb53 hash + mulberry32), the planner and painter |
| app.js | Inputs, URL state, animation, PNG export, copy link |
| fonts/ | Inter and Fira Code (OFL) |

## Components
Button (primary, secondary, link), Input, radio cards (Rule, Palette), card frame, instruction box, status line. No shadcn or Tailwind: the rule's `framework` input allows a static page.

## Routes
One page. State lives in the query string: `?to=&msg=&rule=&palette=&seed=`. Add `&motion=off` to skip the animation.

## Checks (rules-talk/checks/shoot_proto.py)
- Same inputs give identical pixels (also after animating)
- All 36 rule x palette pairs give different cards
- Invalid seed shows the error and disables Download
- Download saves a real PNG with the right name
- No horizontal scroll at 402 px and 375 px; no console errors

## Known gaps and next steps
- VoiceOver pass on a real phone
- "Write your own rule" editor (post-MVP)
- Print export at 5 x 7 in with bleed

## Attendee edition (Dec 14, 2026)
This folder is a copy of rules-talk/prototype/public: six rules (short lines, arcs, color bands, from the center, not straight, geometric figures), six palettes, seed links, Share or Download PNG, and an Inspiration section on Sol LeWitt. The deploy-ready project, README and SOURCES.md live in rules-talk/prototype/.
