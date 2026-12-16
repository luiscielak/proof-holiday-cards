# Accessibility checklist (WCAG AA)

- [x] Text contrast at least 4.5:1 (see color-roles.md)
- [x] Visible focus: 3 px ink outline plus yellow halo on every control
- [x] Skip link to the settings
- [x] Radio groups are real `<fieldset>` + `<legend>` with native radios, so arrow keys work
- [x] Inputs have labels and `aria-describedby` help text; seed error uses `role="alert"` and `aria-invalid`
- [x] Status line uses `role="status"`
- [x] Canvas has `role="img"` and an `aria-label` that names the rule, palette, seed and recipient
- [x] The instruction is real text, so screen readers get the rule
- [x] Reduced motion respected
- [x] 16 px inputs (no iOS zoom), 48 px targets
- [ ] Screen reader pass with VoiceOver on a real phone (not done yet)
