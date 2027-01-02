# Testing

Last run: 2027-01-02, headless Google Chrome, **69 of 69 checks passed**. The number grows as projects are added.

Also on 2027-01-02, by hand-run scripts that are not in this repository: 16 of 16 checks in WebKitGTK, which uses the same engine family as Safari; an axe-core WCAG 2.2 AA audit of every page and demo, with no issues; and HTML validation, with no errors.

`node scripts/e2e.mjs` starts a local server and drives a real browser with mouse, touch and keyboard. It checks:

- all three pages at 1440, 1024, 768, 390 and 320 px
- all 20 versions of the sentence, with both menus open, at each width
- the opening: dragging, keyboard, cleaning itself, and reduced motion
- that the sentence updates the answer, map, project and email
- that map lines meet the words they join
- picking projects by mouse and arrow keys, every project demo, the link from the case study, and tapping on a phone
- that all content shows without JavaScript
- that the address always names the open project, including after Back, Forward and reload
- that opening a project in a new tab leaves the original tab alone
- that every project in the map leads to its link, by mouse and keyboard
- the whole note being encrypted in four scripts, the slider's spoken value, and printing
- link targets, names, image text, unique IDs, canonical links and JSON-LD
- no console errors, blocked resources or outside requests

`node scripts/test-sync.mjs` checks the GitHub update against pretend repos: new, updated, private, forked, broken and removed projects, plus GitHub being down. It then runs the browser checks on the result.

GitHub runs all of this on every push and pull request (`.github/workflows/check.yml`).

Not covered: Firefox, Safari on Apple devices, real phones and screen readers.
