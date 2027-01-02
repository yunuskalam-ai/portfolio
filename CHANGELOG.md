# Changelog

## v2.7.1 — 2027-01-02

### Fixed

- Opening a project in a new tab or window no longer changes the project shown in the original tab.

### Changed

- The daily update says “Published” only after the live site serves the new version.
- Hand-made pages are protected from the daily update automatically, without a list to maintain.

## v2.7.0 — 2027-01-02

### Fixed

- The address now names the project on screen, so a copied link opens the right one. Back and Forward work too.
- “See the project” in the map can be reached by mouse without clicking first, and by keyboard.
- The encryption demo uses the whole note in every script. Long notes in Urdu, Chinese or emoji were cut short.
- The opening slider tells screen readers how far it is.
- Without JavaScript, the email link still holds the message.
- Printing shows every project with its addresses, instead of only the open one.

### Changed

- A Projects link in the header, and every project name visible at once on phones.
- “Send this email” is now “Open email draft”, because that is what it does.
- Every push and pull request is tested by a new read-only `Check` workflow.
- The daily update tests without permission to write, then publishes generated files only.
- GitHub Actions are pinned to exact versions, and line endings are the same on every computer.

## v2.6.0 — 2027-01-02

### Changed

- The name is now a logo: “Yunus” over “Kalam”, with one yellow strip behind the initials. Pointing at it leaves YK.
- New browser icon, home-screen icons and social preview to match.

## v2.5.1 — 2027-01-02

### Fixed

- On phones, the chosen project's name could be out of view in the strip of names.

## v2.5.0 — 2027-01-02

### Changed

- Projects are now things to try: encrypt a note, question an assistant, judge a campaign or roll out a CRM. They replace the list of names and screenshots.
- Projects can be picked by mouse, touch or arrow keys.

### Added

- `live` demos in `content.json`, and a `claim` field in `portfolio.json`.

## v2.4.0 — 2027-01-01

### Added

- MetricConvene case study, read from its own repository, and a link to its product page.

## v2.3.0 — 2027-01-01

### Added

- Privacy and security as a skill, joined to Owntrix and to assistants that show sources.

## v2.2.0 — 2027-01-01

### Added

- Owntrix, with a case study, read from its own repository.
- A `portfolio.json` file is enough to add a project; the topic is now optional.
- Optional `website` and `codeLabel` fields in `portfolio.json`.

### Fixed

- The guide now gives the times the daily update really runs.

## v2.1.0 — 2026-12-26

### Added

- Projects are read from GitHub every day, tested and published. Site text moved to `content.json`.
- Case study pages can come from a project's own `portfolio.json`.
- Project brief and `CLAUDE.md`, with the design and writing rules.
- README rewritten, with screenshots and a project list that updates itself.

## v2.0.0 — 2026-12-26

### Changed

- New design built around CRM and AI solutions: a messy opening that cleans up into a sentence, a map of solutions, skills and projects, and projects that open in place.
- Ask Onboarding case study shortened and restyled. Setup commands and detailed documentation stay in the project's own repository.
- Browser tests rewritten to drag, click, tap and type.
- Content Security Policy no longer allows arbitrary inline scripts or styles.

### Added

- MetricConvene and Daraz Salesforce projects, self-hosted fonts and `llms.txt`.

### Removed

- Dark theme and the copy-email button.

## v1.0.0 — 2026-11-24

### Added

- Original static portfolio for Yunus Kalam with a warm editorial design system.
- Ask Onboarding case study covering overview, run instructions, testing and QA, results, limitations, and documentation.
- Product-led project preview with a cited answer and source document.
- Light/dark themes, responsive navigation, reduced-motion support, and accessible focus states.
- Production metadata: Open Graph/Twitter cards, PWA icons, manifest, sitemap, robots, canonical URLs, and CSP/referrer policies.
- Dependency-free end-to-end browser checks in `scripts/e2e.mjs`.
- Verification record in `TESTING.md` and SHA-256 source checksums in `CHECKSUMS.txt`.
- MIT license, security policy, changelog, and editor configuration.

### Verification

- End-to-end: 26 / 26 checks passed in headless Chrome at 1440, 1024, 768, and 390 widths.
- Static HTML, CSS, JavaScript, local link, and source-integrity checks passed.