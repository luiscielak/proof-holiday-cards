# Color roles: Holiday Cards

Every color has one job.

| Role | Hex | Job | Contrast |
|---|---|---|---|
| Paper | #F6F4EF | Page background | Ink on paper 17.9:1 |
| Ink | #111111 | Text, borders, shadows, focus ring | |
| White | #FFFFFF | Panels, inputs, card frame | Ink on white 18.9:1 |
| Yellow | #FEF852 | Selected option, primary button, focus halo | Ink on yellow 17.1:1 |
| Stone | #E4E1D6 | Dividers | Decorative only |
| Muted | #5A5852 | Help text, captions | On white 7.0:1, on paper 6.4:1 |
| Danger | #C92A2A | Error text and border | On white 5.6:1 |
| Success | #15803D | Success status | On white 5.0:1 |

Rules
- Yellow is never text. It is always a fill behind ink.
- Card palettes live inside the canvas only.
- State never relies on color alone: selected options also get an offset shadow; errors also get a message.
