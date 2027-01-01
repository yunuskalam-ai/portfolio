# Adding and updating projects

The site checks GitHub once a day. GitHub decides the exact time: the first runs started between 13:45 and 14:50 Karachi time. To update it sooner, open **Actions → Update projects → Run workflow**.

## Add a project

1. Make the repo public.
2. Copy [`portfolio.example.json`](portfolio.example.json) into the top folder of that repo as `portfolio.json` and fill it in.

For a quick basic entry without the file, press the gear beside **About** on the repo's page, then add a one-sentence description and the topic `portfolio`.

Newest projects appear first. To take a project off the site, delete its `portfolio.json` and remove the topic if it has one. Private repos, forks and archived repos are never shown.

## Update a project

Edit `portfolio.json` or the screenshot in the project's own repo. This also works for `ask-onboarding` and `metricconvene`: anything in their `portfolio.json` replaces the matching text on the home page. The Ask Onboarding case study is written by hand in `ask-onboarding.html`.

## What each field does

Every field is optional. Without `portfolio.json`, the site uses the repo's name, description, language and website.

| Field | Where it shows | Limit |
| --- | --- | --- |
| `name` | Project title | 40 characters |
| `kind` | Beside the title | 48 |
| `claim` | Finishes the headline after the name, such as "locks what's private." | 48 |
| `summary` | Main text, the map, search data | 260 |
| `result` | Under the main text | 160 |
| `image`, `imageAlt` | Screenshot, and its description | PNG, JPEG or WebP up to 1.5 MB; 200 |
| `demo` | "Open full demo" link | must start with `https://` |
| `website` | "Product page" link | must start with `https://` |
| `codeLabel` | Replaces "View code", for example when only a demo's code is public | 24 |
| `skills` | Joins the project to the map | names already in `content.json` |
| `solution` | Opens this project first for that solution | a solution title from `content.json` |
| `caseStudy` | Its own page, linked from the project | see the example |

## Text that belongs to the site

Solutions, skills, the sentence choices and the three original projects are in `content.json`. To list a new skill, add it there first. Saving that file on `main` rebuilds the site.

## Give a project something to try

Without a demo, a project shows its screenshot. To add one, edit `live` in `content.json`, using the project's id. There are four kinds to reuse:

| `type` | The visitor |
| --- | --- |
| `encrypt` | Types a note and sees it encrypted |
| `ask` | Picks a question and sees the answer and its source passage |
| `verdict` | Drags a number and sees which rule applies |
| `rollout` | Presses each item in the project's `list` until all are live |

Use only real rules, answers and passages from the project, and say in `note` what is saved or simulated.

## If something is wrong

A mistake in one project never breaks the site: its last working version stays, and other projects still update. The run is marked as failed and lists what to fix. GitHub emails you about failed runs if those notifications are on.

GitHub pauses scheduled jobs in a public repo after 60 days without activity. If that happens, press **Enable workflow** on the Actions page.
