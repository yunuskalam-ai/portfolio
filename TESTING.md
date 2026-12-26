# Testing

Last run: 2026-12-26, headless Google Chrome, **41 of 41 checks passed**.

`node scripts/e2e.mjs` starts a local server and drives a real browser with mouse, touch and keyboard. It checks:

- all three pages at 1440, 1024, 768, 390 and 320 px
- all 20 versions of the sentence, with both menus open, at each width
- the opening: dragging, keyboard, cleaning itself, and reduced motion
- that the sentence updates the answer, map, project and email
- that map lines meet the words they join
- projects, the link from the case study, and tapping on a phone
- that all content shows without JavaScript
- link targets, names, image text, unique IDs, canonical links and JSON-LD
- no console errors, blocked resources or outside requests

`node scripts/test-sync.mjs` checks the GitHub update against pretend repos: new, updated, private, forked, broken and removed projects, plus GitHub being down. It then runs the browser checks on the result.

Not covered: Firefox, Safari, real phones and screen readers.
