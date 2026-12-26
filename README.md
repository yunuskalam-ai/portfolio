# Yunus Kalam: CRM and AI solutions

Portfolio site. Plain HTML, CSS and JavaScript, with no framework, build step, tracking or outside requests.

**Live site:** https://yunuskalam-ai.github.io/portfolio/

## How it works

1. **Opening:** 16 messy records clean up into one sentence as the visitor drags. Left alone, it cleans itself after three seconds.
2. **Sentence:** changing the yellow words changes the answer, the map, the open project and the email.
3. **Map:** lines join solutions, skills and projects.
4. **Projects:** each opens in place.

All text is in the HTML, so search engines, AI assistants and visitors without JavaScript get everything. Visitors who ask for reduced motion start on the clean sentence.

## Projects update themselves

Public repos with the topic `portfolio` are added every day, with details from their own `portfolio.json`. See [docs/ADDING-PROJECTS.md](docs/ADDING-PROJECTS.md).

The purpose, design and writing rules are in [Claude/project-brief.md](Claude/project-brief.md).

## Run and test

```sh
node scripts/build.mjs       # after editing content.json or src/index.html
python -m http.server 8000   # then open http://localhost:8000
node scripts/e2e.mjs         # needs Node 22 and Chrome, Edge or Chromium
node scripts/test-sync.mjs   # tests the GitHub update with pretend repos
```

Set `CHROME_PATH` if the browser is not found.

## Where to change things

| What | Where |
| --- | --- |
| Solutions, skills, sentence choices, original projects | `content.json` |
| Projects from GitHub | `portfolio.json` in each project's repo |
| Home page layout and headings | `src/index.html` |
| Messy records in the opening | `RAW` at the top of `script.js` |
| Colours, type, layout | `styles.css` |
| Ask Onboarding case study | `ask-onboarding.html` |
| Social preview | `assets/og-card.html`, saved as `og-image.png` at 1200 by 630 |

Do not edit `index.html`, `synced.json`, `sitemap.xml`, `llms.txt`, `CHECKSUMS.txt` or `images/github/` by hand. They are generated.

The inline script in `src/index.html` is allowed by a hash in the page's Content Security Policy. If you edit it, update the hash; the tests fail if it is wrong.

## Deployment

GitHub Pages serves the root of `main`. To move to a custom domain, replace `https://yunuskalam-ai.github.io/portfolio/` in `content.json`, `src/index.html`, `ask-onboarding.html` and `robots.txt`, change `/portfolio/` to `/` in `404.html`, then run the build.

## License

MIT, see `LICENSE`. The fonts in `fonts/` are under the SIL Open Font License, included beside them.
