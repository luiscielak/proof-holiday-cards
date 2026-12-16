# Mid-fi components: Holiday Cards

Standard inventory from the rule, trimmed to what two screens use. Rows marked "not used" stay listed so /hifi and /ui-proto know they were considered.

| Component | Used | Where |
|---|---|---|
| Button | yes | Shuffle, Download PNG, Copy link, Draw it again (link style) |
| Input | yes | To, Message, Seed |
| Select | yes, as radio cards | Rule, Palette |
| Card | yes | Card frame, settings panel, instruction box |
| Toast | yes, as inline status | Under the buttons |
| Dialog | no | Copy-link fallback uses the browser prompt |
| Sheet, Tabs, Pagination, Table, Navbar, Sidebar | not used | |

## Button
- **Anatomy:** label, 2.5 px border, pill radius, min height 48 px.
- **Variants:** primary (filled), secondary (outline), link (underlined text).
- **States:** default, hover (surface tint), focus (3 px outline + 6 px halo), active (shift 2 px), disabled (50% opacity, no shadow), loading (not needed: actions are instant).
- **Props:** `variant`, `disabled`, `onClick`.
- **Keyboard:** Tab to focus, Enter or Space to press.

## Input
- **Anatomy:** label above, field, help text below, error text below help.
- **States:** default, hover, focus, disabled, error (red border, tinted fill, `aria-invalid`), success (n/a).
- **Props:** `maxLength`, `inputMode` (numeric for Seed), `aria-describedby`.
- **Keyboard:** standard text editing.

## Radio card (Select)
- **Anatomy:** visually hidden radio, label box with name and small mono caption (Rule) or swatches (Palette).
- **States:** default, hover, focus (outline on box), selected (filled + offset shadow), disabled (n/a).
- **Keyboard:** Tab into the group, arrow keys move the choice, focus order Rule then Palette.

## Card frame
- **Anatomy:** outer frame (border, offset shadow), canvas, loading overlay.
- **States:** loading ("Drawing..."), drawing (slight tilt, counter running), ready.

## Status line (Toast)
- `role="status"`, `aria-live="polite"`. Success in green, error in red, empty otherwise.

## Focus order (Compose)
Skip link, To, Message, Rule group, Palette group, Seed, Shuffle, Download PNG, Copy link, Draw it again.
