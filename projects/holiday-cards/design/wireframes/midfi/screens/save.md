# Screen: Save

Not a separate page. It is the end state of Compose after Download PNG or Copy link.

## Frame
Status line under the action buttons, full panel width. The browser shows its own download bar or share sheet.

## Component instances
| Instance | Component | Props |
|---|---|---|
| Download PNG | Button primary | file name card-{rule}-{palette}-{seed}.png |
| Copy link | Button secondary | copies the URL with all inputs |
| Status | Status line | success or error text |

## States
| State | What you see |
|---|---|
| default | Empty status line |
| focus | Focus stays on the pressed button |
| success | "Saved card-arcs-evergreen-1217.png" or "Link copied. It opens this exact card." |
| error | "Could not make the PNG. Try again." |
| loading | Not needed: export is synchronous |
| disabled | Download disabled while the seed is invalid |

## Transitions and errors
- Download always exports the finished card, even mid-animation.
- If clipboard access is blocked, show the link in a prompt to copy by hand.
