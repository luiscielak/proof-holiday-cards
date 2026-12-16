# Screen: Compose

## Frame
- **Mobile (402 px):** one column. Header, card frame (full width minus 18 px margins), instruction box, settings panel. Vertical gap space-6.
- **Desktop (1440 px):** max width 1240, two columns: preview `minmax(0,1fr)` and panel 400 px, gap 40 px. Panel is sticky at top 16 px.

## Component instances
| Instance | Component | Props |
|---|---|---|
| To | Input | maxLength 28, default "Jordan Rivera" |
| Message | Input | maxLength 40 |
| Rule | Radio card x 6 | name + "RULE 0n" caption, 2 columns |
| Palette | Radio card x 6 | swatches + name, wraps |
| Seed | Input | inputMode numeric, maxLength 6 |
| Shuffle | Button secondary | |
| Download PNG | Button primary | disabled when seed invalid |
| Copy link | Button secondary | |
| Draw it again | Button link | |

## States
| State | What you see |
|---|---|
| default | Sample card, seed 1217, fully drawn |
| hover | Options and buttons tint |
| focus | 3 px outline + halo on the focused control |
| disabled | Download PNG while the seed is invalid |
| loading | "Drawing..." overlay until fonts load |
| error | Seed field red, message under it |
| success | Card finished, "210 marks placed" |

## Transitions
- Rule, palette or seed change: art redraws over about 2.5 s with an ease-in-out curve; the mark count runs.
- Name or message change: repaint at once, no animation.
- Reduced motion: every change repaints at once.

## Responsive notes
- Under 900 px the panel drops below the card and stops being sticky.
- Options stay at 48 px minimum height for touch.
