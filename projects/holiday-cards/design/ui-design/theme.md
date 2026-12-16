# Hi-fi theme: Holiday Cards

theme: light · brand_color: #FEF852 (Proof yellow) · accent_color: #111111 (ink)

## CSS variables (shadcn names)
```css
:root {
  --background: 42 27% 95%;      /* #F6F4EF paper */
  --foreground: 0 0% 7%;         /* #111111 ink */
  --card: 0 0% 100%;             /* #FFFFFF */
  --card-foreground: 0 0% 7%;
  --primary: 58 99% 66%;         /* #FEF852 yellow */
  --primary-foreground: 0 0% 7%;
  --secondary: 0 0% 100%;
  --secondary-foreground: 0 0% 7%;
  --muted: 45 17% 87%;           /* #E4E1D6 stone */
  --muted-foreground: 48 4% 34%; /* #5A5852 */
  --accent: 58 99% 66%;
  --accent-foreground: 0 0% 7%;
  --destructive: 0 66% 48%;      /* #C92A2A */
  --border: 0 0% 7%;
  --input: 0 0% 7%;
  --ring: 0 0% 7%;
  --radius: 1rem;
}
```

## Tailwind v4 mapping
```css
@theme {
  --color-paper: #F6F4EF; --color-ink: #111111; --color-yellow: #FEF852;
  --color-stone: #E4E1D6; --color-muted: #5A5852;
  --font-sans: "Inter", system-ui, sans-serif; --font-mono: "Fira Code", ui-monospace, monospace;
  --shadow-hard-sm: 3px 3px 0 #111111; --shadow-hard-md: 6px 6px 0 #111111; --shadow-hard-lg: 10px 10px 0 #111111;
}
```

## From mid-fi to hi-fi
| Mid-fi token | Hi-fi value |
|---|---|
| background #F5F5F5 | paper #F6F4EF |
| selected #D4D4D4 | yellow #FEF852 |
| border #262626 | ink #111111, 2 to 3 px |
| shadow-md | hard offset 6 px, no blur |
| system font | Inter (UI), Fira Code (captions, seed) |

Card palettes (inside the art only): Proof, Primary, Evergreen, Frost, Candy, Midnight. They never color the editor.
