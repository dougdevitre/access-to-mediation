# Contributing to Access to Mediation

Thank you for your interest in contributing to this open-source project. We welcome contributions from mediators, attorneys, researchers, technologists, and anyone committed to improving access to quality family mediation.

---

## How to Contribute

### Report Issues
- Use GitHub Issues to report errors, outdated information, or missing content
- Include the specific reference file or template affected
- Cite the applicable standard if relevant

### Suggest Improvements
- Open a GitHub Issue describing your suggestion
- For new templates or reference files, describe the use case and applicable standards

### Submit Changes
1. Fork the repository
2. Create a feature branch (`git checkout -b feature/your-improvement`)
3. Make your changes
4. Submit a pull request with a clear description

---

## Content Standards

All contributions must:

- **Be grounded in published model standards** — cite AFCC/ABA 2025, ABA/AAA/ACR 2005, or other recognized mediation standards
- **Use trauma-informed, court-neutral language** — no inflammatory language, no accusations, no bias
- **Include appropriate disclaimers** — this is educational information, not legal advice
- **Be jurisdiction-aware** — note when guidance may vary by state or jurisdiction
- **Protect confidentiality** — never include real case details, names, or identifying information
- **Be accessible** — write for mediators of varying experience levels

---

## Accessibility Rules for the Tools

`tests/accessibility.test.js` checks these on every pull request:

- **Text is at least 4.5:1 against its background.** For grey text use `#475569` or darker. Use `#166534` for green, `#854d0e` for amber and `#b91c1c` for red. White text goes on `#15803d`, `#2563eb` or a darker fill.
- **Do not fade text with `opacity`.** The one exception is a control that has the `disabled` attribute.
- **Anything a person can click is a `<button>`, a link or a form field.** No `onClick` on a `<div>`, and no pointer cursor on something that does nothing.
- **Every field has a label.** Tie the `<label>` to its field with `htmlFor` and `id`, or give the field an `aria-label`.
- **A button's `aria-label` contains the words shown on the button.**
- **A button that shows a choice says so.** A tab, a filter or an answer that changes color when chosen also needs `aria-pressed`, so a screen reader can tell which one is chosen.
- **Grids of three or more columns fold on a phone.** Use `repeat(auto-fit, minmax(...))`.
- **Small buttons keep a 24px tap target.** A button with 4px of padding or less above and below its words needs `minHeight: 24`. A checkbox that is not inside a `<label>` needs `width: 24, height: 24`.
- **Amounts of money fold on a phone.** Do not put them in a `"1fr 1fr"` grid. Put the tiles in a wrapping flex row, and give an amount in large type `overflowWrap: "break-word"`. See `amountTile` in `app/child-support-calc.jsx`.
- **Forms with a date field fold on a phone.** Do not use a `"1fr 1fr"` grid. Use `repeat(auto-fit, minmax(max(150px, 40%), 1fr))`: two columns when they fit, one when they do not.
- **A row that holds a search box wraps.** Give it `flexWrap: "wrap"`, so a button that appears later moves to a new line.

These tests read the source. They do not replace a check in a browser with a keyboard and a screen reader.

## Priority Contribution Areas

1. **State-specific jurisdiction guides** — how model standards interact with state mediation statutes (use `jurisdictions/TEMPLATE.md`)
2. **Interactive tools and applications** — React components for mediators and parties, including new tools, party preparation features, and enhancements to existing apps in `app/`
3. **Translations** — making templates available in Spanish, French, Mandarin, and other languages
4. **Additional templates** — child interview protocols, co-mediation agreements, and other practice documents
5. **Practice scenarios** — real-world "What do I do when..." situations with standards-based guidance
6. **Research citations** — linking guidance to evidence-based practice research
7. **Accessibility** — plain language versions, visual guides, screen reader compatibility, WCAG 2.1 AA compliance

---

## Code of Conduct

This project follows the [Contributor Covenant Code of Conduct](CODE_OF_CONDUCT.md). By contributing, you agree to abide by its terms.

Core expectations:
- Be respectful and constructive
- Center the wellbeing of families and children in all contributions
- Acknowledge that mediation practices vary across jurisdictions and cultures
- Do not include content that favors one party type over another
- Do not include content that constitutes legal advice

## Security

If you discover a security vulnerability, please report it privately following the process in [SECURITY.md](SECURITY.md). Do not open a public issue for security vulnerabilities.

---

## Questions?

Open a GitHub Issue or contact the maintainer at dougdevitre@gmail.com.
