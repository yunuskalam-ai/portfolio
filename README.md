# Yunus Kalam: CRM and AI solutions

[![Update projects](https://github.com/yunuskalam-ai/portfolio/actions/workflows/update-projects.yml/badge.svg)](https://github.com/yunuskalam-ai/portfolio/actions/workflows/update-projects.yml)

**Live site:** https://yunuskalam-ai.github.io/portfolio/  
**Version:** 2.7.0, 2 January 2027 ([changelog](CHANGELOG.md))

An interactive portfolio that shows what I can solve for a team, and the projects that prove it. It is plain HTML, CSS and JavaScript, with no framework, packages, tracking or outside requests.

## What you can do on the site

1. **Clean up the mess.** Drag the slider and 16 messy CRM records become one clear sentence. Left alone, it cleans itself after three seconds.
2. **Make the sentence yours.** Change the yellow words to match your CRM and your problem. The answer, map, open project and email change with them.
3. **Follow the map.** Lines join solutions, skills and projects.
4. **Try a project.** Type a note and see it encrypted, question an assistant, or drag a cost and watch the verdict change. Longer stories have a case study.

It works by mouse, touch and keyboard, from 320 px wide. All text is in the HTML, so search engines, AI assistants and visitors without JavaScript get everything. Visitors who prefer reduced motion start on the clean sentence.

## Screenshots

| Before: 16 messy records | After: one clear sentence |
| --- | --- |
| ![Messy CRM records scattered above a slider](docs/screenshots/opening.webp) | ![The sentence “We run on Salesforce, but people don’t trust the data”, with an answer below it](docs/screenshots/sentence.webp) |

| Map of solutions, skills and projects | A project you can try |
| --- | --- |
| ![Lines joining “Assistants that show sources” to three skills and three projects](docs/screenshots/map.webp) | ![MetricConvene giving the verdict “Cut” for a $42 cost per lead](docs/screenshots/projects.webp) |

**On a phone**

![Three phone screens: the messy records, the clear sentence, and a tapped skill with its explanation](docs/screenshots/phone.webp)

Taken from version 2.5.0. Retake them when the design changes.

## Projects

<!-- projects:start -->
| Project | What it is | Result |
| --- | --- | --- |
| [Owntrix](https://yunuskalam-ai.github.io/portfolio/owntrix-site.html) | Private workspace with an encrypted Vault | In private pilot, not yet open for sign-up. The public demo runs on sample data, with a simulated Vault and AI. |
| [Ask Onboarding](https://yunuskalam-ai.github.io/portfolio/ask-onboarding.html) | AI assistant with sources | 15 of 16 test questions answered correctly. All 4 unanswerable ones refused. |
| [MetricConvene](https://yunuskalam-ai.github.io/portfolio/metricconvene.html) | Marketing data in one model | The demo runs on sample data. Salesforce and HubSpot revenue is next. |
| Daraz Salesforce | One CRM, five countries | Sales, Service and Marketing Cloud. |
<!-- projects:end -->

This list and the site update themselves. Every day, a GitHub Action finds my public repos that have a `portfolio.json` file or the topic `portfolio`, reads their details, rebuilds the pages, tests them in Chrome and publishes any change. See [Adding and updating projects](docs/ADDING-PROJECTS.md).

## Run it yourself

You need Node 22 or later. The browser tests also need Chrome, Edge or Chromium. There is nothing to install.

```sh
git clone https://github.com/yunuskalam-ai/portfolio.git
cd portfolio
node scripts/build.mjs       # build the pages
python -m http.server 8000   # then open http://localhost:8000
```

| Test | Checks |
| --- | --- |
| `node scripts/e2e.mjs` | The site in a real browser: dragging, clicking, typing, tapping, layout and links |
| `node scripts/test-sync.mjs` | The daily update, against pretend GitHub repos |

Set `CHROME_PATH` if the browser is not found. [TESTING.md](TESTING.md) lists what is and isn't covered.

## Change something

Read [the project brief](Claude/project-brief.md) first. It has the purpose, design and writing rules. [CLAUDE.md](CLAUDE.md) gives the same rules to Claude Code.

| What | Where |
| --- | --- |
| Solutions, skills, sentence choices, original projects | `content.json` |
| Projects from GitHub | `portfolio.json` in each project's repo |
| Home page layout and headings | `src/index.html` |
| Messy records in the opening | `RAW` at the top of `script.js` |
| Colours, type, layout | `styles.css` |
| Ask Onboarding case study | `ask-onboarding.html` |
| Social preview | `assets/og-card.html`, saved as `og-image.png` at 1200 by 630 |
| Tests on every change | `.github/workflows/check.yml` |
| Daily update | `.github/workflows/update-projects.yml` and `scripts/sync.mjs` |

Generated, so do not edit by hand: `index.html`, `synced.json`, `sitemap.xml`, `llms.txt`, `CHECKSUMS.txt`, `images/github/`, and the project list above.

The inline script in `src/index.html` is allowed by a hash in the page's Content Security Policy. If you edit it, update the hash; the tests fail if it is wrong.

## Deployment

GitHub Pages serves the root of `main`, so a push to `main` goes live. To move to a custom domain, replace `https://yunuskalam-ai.github.io/portfolio/` in `content.json`, `src/index.html`, `ask-onboarding.html`, `robots.txt`, `styles.css` (print addresses) and this file, change `/portfolio/` to `/` in `404.html`, then run the build.

## Contact

[yunuskalam@gmail.com](mailto:yunuskalam@gmail.com) · [LinkedIn](https://www.linkedin.com/in/yunuskalam/) · [Report a security problem](SECURITY.md)

## License

MIT, see [LICENSE](LICENSE). The fonts in `fonts/` are under the SIL Open Font License, included beside them.
