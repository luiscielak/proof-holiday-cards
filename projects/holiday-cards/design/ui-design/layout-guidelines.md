# Layout guidelines: Holiday Cards

## Grid
- Desktop: max 1240 px, two columns (preview, 400 px panel), 40 px gap, panel sticky.
- Mobile: one column, 18 px margins, 24 px gap. Header clears the Dynamic Island with safe-area inset plus 20 px.

## Spacing
4 px base: 4, 8, 12, 16, 20, 24, 32, 40. Panel padding 24 (desktop) and 18 (mobile).

## Density
Comfortable. Touch targets at least 48 px tall (44 px for palette chips).

## Elevation
No blur. Hard offset shadows only: 3 px (selected), 6 px (panel), 10 px (card frame).

## Motion
- Art draws mark by mark over 2.6 s, ease-in-out. The mark counter runs with it.
- The card frame tilts 0.4 degrees while drawing and settles when done.
- `prefers-reduced-motion`: no tilt, no animation, card appears at once.
