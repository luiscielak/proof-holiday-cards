# Run notes: holiday-cards

Rules: the ai-product-design-rules repo, main @ 276bd5f. Each stage below was carried out by reading its rule file and following its Behavior, Output and Acceptance sections.

## Stage prompts

```text
/new-project project_name:"holiday-cards" include_marketing:false

/prd using docs/design-brief.md

/lofi screens:[compose, save] primary_flows:[make-a-card, try-another-seed, save-and-share] breakpoints:[mobile, desktop]

/midfi screens:[compose, save] accessibility_targets:"WCAG AA"

/hifi theme:"light" brand_color:"#FEF852" accent_color:"#111111"

/ui-proto framework:"single static HTML file" data:"mock" theming:"light"
```

## Decisions and deviations (written down, as the workflow asks)

| Stage | Default | This run | Why |
|---|---|---|---|
| /new-project | Next.js app in `app/` | Empty `app/`, static HTML planned | The brief asks for no backend and no build step, like Finley in the repo README. |
| /lofi | Title format "Screen, dash, Breakpoint" | "Screen (Breakpoint)" | House style avoids long dashes. Same information. |
| /midfi | shadcn inventory (Table, Sidebar, Pagination...) | Only components the two screens use; the rest are marked "not used" | A two-screen tool. Listing unused components adds noise. |
| /hifi | theme: dark | theme: light | Cards print on paper; the editor matches. |
| /ui-proto | Next.js, Tailwind, shadcn | One static HTML page, plain CSS, two small JS files | The rule allows a different `framework`; acceptance criteria still apply. |

## Stage checklist

- [x] /new-project: folders, README, PRD template
- [x] /prd: 13 sections, FRs map to stories and metrics
- [x] /lofi: 2 screens x 2 breakpoints + legend, empty/loading/error states
- [x] /midfi: tokens, components, 2 screen specs, ui.html with phone and browser frames
- [x] /hifi: theme, color roles, gallery in device frames, layout, accessibility
- [x] /ui-proto: runnable app, README-proto.md, checks in `rules-talk/checks/shoot_proto.py`
