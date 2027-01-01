# Portfolio brief

Rules for anyone, including Claude, who changes this site. This file is public: keep private plans, costs, deadlines, passwords and security notes out of it.

## Purpose

The site shows what Yunus Kalam, CRM and AI Solution Expert, can solve for a team, and proves it with projects.

- **Show:** the hero, solutions, skills, projects and contact.
- **Never show:** work history or a job timeline. That stays on [LinkedIn](https://www.linkedin.com/in/yunuskalam/). Do not add a phone number.
- **Feel:** neat, clean, minimal and interactive.

## How the page works

1. Messy records clean up into one sentence as the visitor drags.
2. Changing the yellow words in the sentence changes the answer, map, open project and email.
3. The map joins solutions, skills and projects.
4. Projects are things to try, not pictures to look at. The visitor picks one on the left and plays with it in the dark panel. Longer stories get a case study page.

Keep these parts connected. A new section must earn its place by helping a visitor see a solution or its proof.

## Design rules

| Element | Rule |
| --- | --- |
| Background | `#FAFBFA` |
| Text | `#101312`; quiet text `#59625E` |
| Highlight | `#FFE45C`, only for marked words, the chosen item and results |
| Lines | `#CDD4D1`, one pixel |
| Type | Funnel Display for headings, Funnel Sans at 18 px for text, Geist Mono for the messy records only |
| Shapes | Square corners, no cards, no shadows, no gradients |
| Dark panel | `#101312`, only for the part of a project visitors can try |
| Motion | Only the opening moves by itself, and not for visitors who prefer reduced motion |

Add a project filter only at six or more projects.

## Writing rules

- Plain words and short sentences. Say what was done, not how impressive it is.
- Give each project one measured result, or say plainly that it is a demo on sample data.
- Use plain counts, such as "15 of 16 test questions", not a percentage alone.
- Never invent a number, client, quote, certificate or result. If a fact is not in the project's repo or confirmed by Yunus, ask him.
- Describe unfinished work as next, not as done.
- Use one title everywhere: CRM and AI Solution Expert.

## Projects

Public repos with a `portfolio.json` file or the topic `portfolio` are added every day. Follow [docs/ADDING-PROJECTS.md](../docs/ADDING-PROJECTS.md). Do not add GitHub projects to the pages by hand, and never name or describe a private repo.

## Files

| Edit | For |
| --- | --- |
| `content.json` | Solutions, skills, sentence choices and the original projects |
| `src/index.html` | Home page layout and headings |
| `styles.css`, `script.js` | Look and behaviour |
| `ask-onboarding.html` | That case study |

Generated, so never edit by hand: `index.html`, `synced.json`, `sitemap.xml`, `llms.txt`, `CHECKSUMS.txt`, `images/github/`, the project list in `README.md`, and any page marked "Built by scripts/build.mjs".

## Technical rules

- Plain HTML, CSS and JavaScript. No framework, packages, trackers or outside requests.
- All text stays in the HTML, so search engines, AI assistants and visitors without JavaScript get everything.
- Every page works from 320 px wide, by keyboard and by touch.

## Before publishing

```sh
node scripts/build.mjs
node scripts/e2e.mjs
node scripts/test-sync.mjs   # if a file in scripts/ changed
```

`main` is the live site. Make larger changes on a branch, and merge only when Yunus approves.
