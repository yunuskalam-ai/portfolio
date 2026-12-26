# Yunus Kalam: CRM and AI solutions

Portfolio site. Plain HTML, CSS and JavaScript, with no framework, build step, tracking or outside requests.

**Live site:** https://yunuskalam-ai.github.io/portfolio/

## How it works

1. **Opening:** 16 messy records clean up into one sentence as the visitor drags. Left alone, it cleans itself after three seconds.
2. **Sentence:** changing the yellow words changes the answer, the map, the open project and the email.
3. **Map:** lines join solutions, skills and projects.
4. **Projects:** each opens in place.

All text is in the HTML, so search engines, AI assistants and visitors without JavaScript get everything. Visitors who ask for reduced motion start on the clean sentence.

## Run and test

```sh
python -m http.server 8000   # then open http://localhost:8000
node scripts/e2e.mjs         # needs Node 22 and Chrome, Edge or Chromium
```

Set `CHROME_PATH` if the browser is not found. See `TESTING.md` for what is checked.

## Where to change things

| What | Where |
| --- | --- |
| Sentence choices, solutions, skills, projects, contact | `index.html` |
| Which solution joins which skill, and which skill joins which project | `data-to` on each `.node` in `index.html` (positions count from 0) |
| Which project a solution opens | `data-proof` on each `.answer` in `index.html` |
| Messy records in the opening | `RAW` at the top of `script.js` |
| Colours, type, layout | `styles.css` |
| Case study | `ask-onboarding.html` |
| Social preview | `assets/og-card.html`, saved as `og-image.png` at 1200 by 630 |

If you add or remove a solution, update its menu option, `.answer`, `.node` and `.fact` together, in the same order. A changed skill needs its `.node` and `.fact`. Also update `llms.txt` and the JSON-LD in the page head.

The inline script in `index.html` is allowed by a hash in the page's Content Security Policy. If you edit it, update the hash; the tests fail if it is wrong.

## Deployment

GitHub Pages serves the root of `main`. To move to a custom domain, replace `https://yunuskalam-ai.github.io/portfolio/` in the two pages, `sitemap.xml`, `robots.txt` and `llms.txt`, and change `/portfolio/` to `/` in `404.html`.

## License

MIT, see `LICENSE`. The fonts in `fonts/` are under the SIL Open Font License, included beside them.
