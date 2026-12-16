# PRD: Holiday Cards

## 1. Overview
- **product_name:** Holiday Cards
- **elevator_pitch:** Pick a written rule, a palette and a seed. The page draws a holiday card from the rule, mark by mark, and you download it as a PNG.
- **problem_statement:** Making a personal card means design software or a template everyone else used. People want something one of a kind in about a minute.

## 2. Goals and Non-Goals
**Goals**
- G1: From open to downloaded card in under 60 seconds.
- G2: Every card is reproducible from its rule, palette and seed.
- G3: Make the "written rule" idea visible, so the card explains itself.

**Non-Goals**
- Accounts, saving cards on a server, sending cards by email
- Freehand editing of the art
- Print ordering

## 3. Target Users and Personas
- **The last-minute sender (primary).** Wants a card tonight, on a phone, with a name on it.
- **The tinkerer.** Shuffles seeds and rules to find a favorite, then shares the link.
- **The host.** Shows it live in a talk; needs it fast, offline-friendly and repeatable.

## 4. User Stories and Primary Flows
| ID | Story |
|---|---|
| US-01 | As a sender, I want to type a name and message, so the card is for someone. |
| US-02 | As a sender, I want to choose a rule and read what it says, so I know why the card looks this way. |
| US-03 | As a sender, I want to pick a palette, so the card fits the season. |
| US-04 | As a tinkerer, I want to change or shuffle the seed, so I can find a card I like. |
| US-05 | As a tinkerer, I want the same seed to bring back the same card, so I never lose a favorite. |
| US-06 | As a sender, I want to download a PNG, so I can text or print it. |
| US-07 | As a tinkerer, I want a link that opens my exact card, so I can share it. |

**Primary flows**
1. make-a-card: open, type name, pick rule and palette, watch it draw
2. try-another-seed: shuffle or type a seed, card redraws; type the old seed, old card returns
3. save-and-share: download PNG, or copy link

## 5. Scope
| MVP (Dec 17) | Post-MVP |
|---|---|
| 6 rules, 6 palettes, seed, name, message | Custom rule editor (write your own instruction) |
| Animated drawing, instant PNG export | Print sizes and bleed |
| Shareable link | Gallery of community cards |

## 6. Functional Requirements
| ID | Requirement | Stories | Metric |
|---|---|---|---|
| FR-001 | Name field, 0 to 28 characters, shown as "For {name}" on the card. Blank hides the line. | US-01 | M1 |
| FR-002 | Message field, 0 to 40 characters. | US-01 | M1 |
| FR-003 | At least 3 rules; each shows its full written instruction, with the seed filled in. | US-02 | M3 |
| FR-004 | At least 4 palettes, each with background, ink and 4 colors. | US-03 | M1 |
| FR-005 | Seed field (1 to 999999) and a Shuffle button. | US-04 | M2 |
| FR-006 | Rendering is deterministic: same rule, palette and seed always give identical pixels. | US-05 | M4 |
| FR-007 | The art draws in over about 2.5 s, mark by mark, with a live count of marks placed. Reduced motion draws at once. | US-02 | M3 |
| FR-008 | Download PNG, 1200 x 1680 px (5:7), named card-{rule}-{palette}-{seed}.png. | US-06 | M1 |
| FR-009 | The URL holds all inputs; Copy link copies it. | US-07 | M2 |
| FR-010 | An invalid seed shows an inline error and disables Download. | US-04 | M4 |

## 7. Non-Functional Requirements
- **NFR-001 Performance:** first card visible within 1 s on a mid-range phone; text edits repaint within 100 ms.
- **NFR-002 Privacy:** no network calls after load; nothing stored.
- **NFR-003 Accessibility:** WCAG AA contrast on the editor; all controls reachable by keyboard with a visible focus ring; the canvas has a text description.
- **NFR-004 Portability:** static files only; runs from any static host or a laptop.

## 8. Acceptance Criteria
```gherkin
Given rule "Arcs", palette "Evergreen" and seed 1217
When I reload the page with the same inputs
Then the card is pixel-identical

Given the seed field contains "abc"
Then I see "Use a whole number from 1 to 999999."
And the Download button is disabled

Given a finished card
When I press Download PNG
Then a 1200 x 1680 PNG named card-arcs-evergreen-1217.png is saved
```

## 9. Success Metrics
| ID | Metric | Baseline | Target | Timeframe | Method |
|---|---|---|---|---|---|
| M1 (north star) | Share of people who try it and download a card | none | 60% | Dec 17 meetup | Show of hands after the demo |
| M2 | Median seeds tried before download | none | 3 or more | Dec 17 to Dec 31 | Hallway test with 5 people, counted by watching |
| M3 | People who can say what the rule did | none | 4 of 5 | Dec 17 | Ask after the demo: "What did the rule say?" |
| M4 | Determinism check passes | n/a | 100% of 36 rule x palette pairs | Every change | Automated check (shoot_proto.py) |

## 10. Dependencies and Constraints
- Canvas 2D API; Inter and Fira Code fonts bundled locally
- No backend, no analytics, no accounts

## 11. Assumptions and Open Questions
- Assumes a 5:7 card suits both phone sharing and printing.
- Open: should a custom "write your own rule" mode ship after the meetup?

## 12. Risks and Mitigations
| Risk | Mitigation |
|---|---|
| Some seeds make busy, ugly cards | Tune each rule's ranges; Shuffle is one tap |
| Venue Wi-Fi fails during the demo | Everything runs from local files |
| Long names overflow | Text shrinks to fit; 28-character limit |

## 13. Release Plan and Milestones
| Date | Milestone |
|---|---|
| Dec 14 | PRD, lo-fi, mid-fi, hi-fi, prototype |
| Dec 16 | Run-through on phone and projector |
| Dec 17 | Live demo at the meetup |
