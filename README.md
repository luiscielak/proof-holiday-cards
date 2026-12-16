# Holiday Cards: one brief, six stages, one working app

Holiday Cards is a holiday card generator built like a Sol LeWitt wall drawing. You pick a written rule, a palette and a seed, and the page carries out the rule. Same inputs, same card, every time.

This folder holds the whole trail behind it: the one-page brief, every file the six stages wrote, the finished prototype, and the rule files that guided each stage. It was prepared for the Proof Meetup Philadelphia lightning talk on Dec 17, 2026.

**Live app:** https://proof-rule-cards.netlify.app

## The rules

The folder `.cursor/rules/` holds the seven rule files from the ai-product-design-rules workflow. `00-workflow.mdc` maps the six commands to six roles. Each role has its own rule file, reads what the stage before it wrote, and writes a file the next stage reads.

| Step | Command | Role | Rule file | Writes |
|---|---|---|---|---|
| 1 | `/new-project` | Project Manager | `.cursor/rules/01-new-project.mdc` | `projects/holiday-cards/` folders |
| 2 | `/prd` | Product Owner | `.cursor/rules/02-prd.mdc` | `docs/PRD.md` |
| 3 | `/lofi` | UX Designer | `.cursor/rules/03-lofi.mdc` | `design/wireframes/lofi/` |
| 4 | `/midfi` | Product Designer | `.cursor/rules/04-midfi.mdc` | `design/wireframes/midfi/` |
| 5 | `/hifi` | UI Designer | `.cursor/rules/05-hifi.mdc` | `design/ui-design/` |
| 6 | `/ui-proto` | UI Engineer | `.cursor/rules/06-ui-proto.mdc` | `app/` |

To run the workflow yourself, open this folder in Cursor. The slash commands load the matching rule file.

## The trail, stage by stage

All paths below are inside `projects/holiday-cards/`.

### 0. The brief (written by hand)
- File: `docs/design-brief.md`
- The only file written by hand. One page: the idea, who it is for, what it must have, what it must not, and one test (a finished card in under 60 seconds).
- How to view: open it in any text editor or Markdown viewer.

### 1. `/new-project`: Project Manager
- Output: the folder layout in `projects/holiday-cards/`, plus `README.md`.
- Sets up `app/`, `docs/` and `design/` so every later stage knows where to read and write.

### 2. `/prd`: Product Owner
- File: `docs/PRD.md`
- Reads the brief. Writes goals, user stories, and a functional requirements table where every requirement maps to a story and a metric. See FR-006: same rule, palette and seed always give identical pixels.
- How to view: Markdown viewer.

### 3. `/lofi`: UX Designer
- Files: `design/wireframes/lofi/compose-desktop.txt`, `compose-mobile.txt`, `save-desktop.txt`, `save-mobile.txt`, `legend.md`
- Reads the PRD. Draws the two screens (Compose and Save) as ASCII frames for desktop and phone, with a shared legend. No colors yet.
- How to view: open the `.txt` files in a text editor with a monospace font, and turn off line wrapping.

### 4. `/midfi`: Product Designer
- Files: `design/wireframes/midfi/ui.html`, `tokens.md`, `components.md`, `screens/compose.md`, `screens/save.md`
- Reads the lo-fi frames. Builds the real layout in gray: spacing and type tokens, components, screen specs, and an HTML overview that shows each screen in a phone frame and a browser frame.
- How to view: open `ui.html` in a browser (double-click it).

### 5. `/hifi`: UI Designer
- Files: `design/ui-design/component-gallery.html`, `theme.md`, `color-roles.md`, `layout-guidelines.md`, `accessibility-checklist.md`, `assets/`
- Reads the mid-fi overview. Adds the brand: theme, color roles, card palettes, layout rules, and a component gallery with every state.
- How to view: open `component-gallery.html` in a browser (double-click it).

### 6. `/ui-proto`: UI Engineer
- Files: `app/index.html`, `app/styles.css`, `app/rules.js`, `app/app.js`, `app/inspiration.js`, `app/README-proto.md`
- Reads the hi-fi gallery. Builds a prototype you can click: one static page, no backend, no build step.
- How to view: see below.

## How to view the HTML files

The two design HTML files open straight from disk: double-click `projects/holiday-cards/design/wireframes/midfi/ui.html` and `projects/holiday-cards/design/ui-design/component-gallery.html`.

For the prototype, use a small local server:

```bash
cd projects/holiday-cards/app
python3 -m http.server 8737
```

Then open http://127.0.0.1:8737. Try a different rule, then a different seed, then put the first seed back: the same card returns.

The same prototype is online at https://proof-rule-cards.netlify.app.

## Run notes

`RUN-NOTES.md` lists the exact prompt for each stage, and where this run wrote down a decision or departed from a default (for example, one static HTML page instead of the Next.js default, because the brief asked for no build step).

## Folder map

```
.
├── README.md
├── RUN-NOTES.md
├── .cursor/rules/            the seven rule files
└── projects/holiday-cards/
    ├── README.md
    ├── docs/
    │   ├── design-brief.md   brief, written by hand
    │   └── PRD.md            /prd
    ├── design/
    │   ├── wireframes/
    │   │   ├── lofi/         /lofi: ASCII frames + legend
    │   │   └── midfi/        /midfi: tokens, components, screens, ui.html
    │   └── ui-design/        /hifi: theme, color roles, component-gallery.html
    └── app/                  /ui-proto: the working prototype
```

Fonts are Inter and Fira Code, under the SIL Open Font License 1.1 (see `projects/holiday-cards/app/assets/fonts/LICENSES.md`).
