# Holiday Cards

A holiday card generator that works like a Sol LeWitt wall drawing: you pick a written rule, a palette and a seed, and the page carries out the rule. Same inputs, same card, every time. Download it as a PNG.

| Field | Value |
|---|---|
| `project_name` | `holiday-cards` |
| `project_type` | `ai-product-design` |
| `include_marketing` | `false` |
| Product name | Holiday Cards |
| Prototype | Static HTML in `app/` (no backend, no build step) |

## Folders

```
holiday-cards/
├── app/                     # /ui-proto: index.html, rules.js, app.js, styles.css
├── docs/
│   ├── design-brief.md      # input for /prd
│   ├── PRD.md               # /prd
│   └── presentations/
└── design/
    ├── wireframes/
    │   ├── lofi/            # /lofi: ASCII frames + legend.md
    │   └── midfi/           # /midfi: tokens, components, screens/, ui.html
    └── ui-design/           # /hifi: theme, color roles, gallery, layout, a11y
```

## Run the prototype

```bash
cd app
python3 -m http.server 8737
```

Open http://127.0.0.1:8737. Try a different rule, then a different seed, then put the first seed back: the same card returns.
