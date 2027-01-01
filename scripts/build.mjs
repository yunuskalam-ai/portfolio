// Builds index.html, extra case studies, sitemap.xml, llms.txt and CHECKSUMS.txt
// from content.json (edited by hand) and synced.json (written by sync.mjs).
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { imageSize } from './lib.mjs';

const root = process.env.SITE_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const at = (f) => path.join(root, f);
const read = (f) => readFileSync(at(f), 'utf8');
const json = (f) => JSON.parse(read(f));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ld = (o) => JSON.stringify(o, null, 2).replace(/</g, '\\u003c');

const c = json('content.json'), synced = json('synced.json');
const U = c.site;
const updatedOf = (p) => p.updated || c.updated;

// Projects found on GitHub come first, newest first. Details in a project's own
// portfolio.json also replace the matching text of a project listed in content.json.
const projects = [
  ...synced.projects,
  ...c.projects.map((p) => {
    const o = (p.repo && synced.overrides[p.repo]) || {};
    const study = o.caseStudy ? [{ label: 'Read the case study', url: p.id + '.html' }] : [];
    return { ...p, ...o, links: [...study, ...(p.links || [])] };
  })
];
const ids = projects.map((p) => p.id);
if (new Set(ids).size !== ids.length) throw new Error('Two projects share an id: ' + ids.join(', '));
const skillNames = c.skills.map((s) => s.name);
const skillAt = (name) => {
  const i = skillNames.findIndex((s) => s.toLowerCase() === name.toLowerCase());
  if (i < 0) throw new Error(`Skill "${name}" is not in content.json`);
  return i;
};
const mapped = projects.filter((p) => p.skills?.length);
const proof = (s) => {
  const id = projects.find((p) => p.solution?.toLowerCase() === s.title.toLowerCase())?.id || s.project;
  if (!ids.includes(id)) throw new Error(`Solution "${s.title}" points at a missing project: ${id}`);
  return id;
};

const picture = (p) => {
  if (!p.image) return p.list ? `<ul class="places">${p.list.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  const { width, height } = imageSize(readFileSync(at(p.image)));
  const small = p.image.replace(/(\.\w+)$/, '-720$1');
  const set = existsSync(at(small)) ? ` srcset="${small} 720w, ${p.image} ${width}w" sizes="(min-width: 1000px) 680px, 90vw"` : '';
  const crop = p.imageCrop === 'wide' ? ' wide' : height > width ? ' tall' : '';
  return `<img class="shot${crop}" src="${p.image}"${set} width="${width}" height="${height}" alt="${esc(p.imageAlt || p.name + ' screenshot')}" loading="lazy" decoding="async">`;
};
// The part of a project that visitors can try. Everything is readable without JavaScript.
const demo = (p, d) => {
  const inner = {
    encrypt: () => `<label class="ask" for="${p.id}-note">${esc(d.label)}</label>
                <textarea id="${p.id}-note" class="big" rows="2" maxlength="90" autocomplete="off" spellcheck="false">${esc(d.sample)}</textarea>
                <p class="ask">${esc(d.stored)}</p>
                <p class="cipher" aria-hidden="true">Encrypted text appears here.</p>`,
    ask: () => `<p class="ask" id="${p.id}-ask">${esc(d.label)}</p>
                <div class="choices" role="group" aria-labelledby="${p.id}-ask">${d.items.map((x, n) => `<button type="button" class="choice" aria-pressed="${n === 0}">${esc(x.question)}</button>`).join('')}</div>
                <div class="replies" aria-live="polite">${d.items.map((x, n) => `<div class="reply${n ? '' : ' on'}"><p class="big">${esc(x.answer)}</p><p class="ask">${esc(x.source)}</p><ul>${x.passage.map((t) => (t[0] === '*' ? `<li><mark>${esc(t.slice(1))}</mark></li>` : `<li>${esc(t)}</li>`)).join('')}</ul></div>`).join('')}</div>`,
    verdict: () => `<div class="replies" aria-live="polite">${d.rules.map((x, n) => `<div class="reply${n ? '' : ' on'}" data-over="${x.over}"><p class="huge"><mark>${esc(x.verdict)}</mark></p><p class="big">${esc(x.why)}</p><p>${esc(x.plan)} <span class="ask">${esc(x.rule)}</span></p></div>`).join('')}</div>
                <div class="dial"><label for="${p.id}-cost">${esc(d.label)}</label><output for="${p.id}-cost">$${d.start}</output></div>
                <input id="${p.id}-cost" type="range" min="${d.min}" max="${d.max}" step="1" value="${d.start}" autocomplete="off">`,
    rollout: () => `<p class="ask" id="${p.id}-ask">${esc(d.label)}</p>
                <div class="places" role="group" aria-labelledby="${p.id}-ask">${p.list.map((x, n) => `<button type="button" class="place" aria-pressed="${n === 0}"><span>${esc(x)}</span></button>`).join('')}</div>
                <p class="big tally" aria-live="polite" data-start="${esc(d.start)}" data-done="${esc(d.done)}">${esc(d.done)}</p>`
  }[d.type];
  if (!inner) throw new Error(`Unknown demo type "${d.type}" for ${p.id}`);
  return `              <div class="live" data-live="${d.type}">
                ${inner()}
                <p class="fine">${esc(d.note)}</p>
              </div>`;
};
const column = (key, title, rows) => `        <div class="col col-${key}">
          <h3>${title}</h3>
          <ul>
${rows.map(([label, to, extra = '']) => `            <li><button type="button" class="node" data-col="${key}" data-to="${to.join(' ')}"${extra}><span>${esc(label)}</span></button></li>`).join('\n')}
          </ul>
        </div>`;
const options = (rows) => rows.map(([label, data = ''], n) => `<button type="button" class="opt"${n ? '' : ' aria-current="true"'}${data}>${esc(label)}</button>`).join('');
const facts = [
  ...c.solutions.map((s) => ['a', s.title, esc(s.summary)]),
  ...c.skills.map((s) => ['b', s.name, esc(s.text)]),
  ...mapped.map((p) => ['c', p.name, `${esc(p.summary)} <a href="#${p.id}">See the project</a>`])
];

const mailTool0 = c.tools[0].inEmail || c.tools[0].name;
const parts = {
  tool0: esc(c.tools[0].name),
  mailTool0: esc(mailTool0),
  mailBody: encodeURIComponent(`Hi Yunus, we run on ${mailTool0}, but ${c.solutions[0].problem}. Can we talk?`),
  pain0: esc(c.solutions[0].problem),
  toolMenu: options(c.tools.map((t) => [t.name, ` data-mail="${esc(t.inEmail || t.name)}" data-note="${esc(t.note)}"`])),
  painMenu: options(c.solutions.map((s) => [s.problem])),
  answers: c.solutions.map((s, n) => `        <article class="answer${n ? '' : ' on'}" data-proof="${proof(s)}">
          <div>
            <h2>${esc(s.title)}</h2>
            <p class="note"${n ? ' hidden' : ''}>${esc(c.tools[0].note)}</p>
          </div>
          <ol>
${s.steps.map((step, i) => `            <li><span>${['First', 'Then', 'Last'][i]}</span> ${esc(step)}</li>`).join('\n')}
          </ol>
        </article>`).join('\n'),
  map: [
    column('a', 'Solutions', c.solutions.map((s) => [s.title, s.skills.map(skillAt)])),
    '          <svg class="wire" data-wire="a" aria-hidden="true"></svg>',
    column('b', 'Skills', c.skills.map((s, n) => [s.name, mapped.flatMap((p, i) => (p.skills.some((k) => skillAt(k) === n) ? [i] : []))])),
    '          <svg class="wire" data-wire="b" aria-hidden="true"></svg>',
    column('c', 'Projects', mapped.map((p) => [p.name, [], ` data-project="${p.id}"`]))
  ].join('\n'),
  facts: facts.map(([col, label, text], n) => `        <p class="fact${n ? '' : ' on'}" data-col="${col}"><strong>${esc(label)}</strong><span>${text}</span></p>`).join('\n'),
  projectIndex: projects.map((p) => `            <a class="pick" href="#${p.id}"><span class="pickname">${esc(p.name)}</span><span class="kind">${esc(p.kind)}</span></a>`).join('\n'),
  projects: projects.map((p) => {
    const live = c.live?.[p.id], claim = live?.claim || p.claim;
    const links = (p.links || []).map((l, n) => `<a${n ? '' : ' class="solid"'} href="${esc(l.url)}">${esc(l.label)}</a>`).join('');
    return `            <section class="project" id="${p.id}">
              <h3>${esc(p.name)}${claim ? ' ' + esc(claim) : ''}</h3>
${live ? demo(p, live) : p.image || p.list ? `              <div class="still">${picture(p)}</div>` : ''}
              <div class="copy">
                <p>${esc(p.summary)}</p>
                <div>${p.result ? `<p class="quiet">${esc(p.result)}</p>` : ''}${links ? `<p class="links">${links}</p>` : ''}</div>
              </div>
            </section>`;
  }).join('\n'),
  jsonld: ld({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Person', '@id': U + '#yunus', name: 'Yunus Kalam', url: U, jobTitle: 'CRM and AI Solution Expert',
        description: 'Turns messy CRM data into something people trust, using Salesforce, HubSpot, Microsoft Fabric and tested AI assistants.',
        email: 'mailto:yunuskalam@gmail.com', knowsAbout: [...skillNames, 'CRM'],
        sameAs: ['https://www.linkedin.com/in/yunuskalam/', 'https://github.com/yunuskalam-ai'],
        makesOffer: c.solutions.map((s) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: s.title, description: s.summary } }))
      },
      { '@type': 'WebSite', '@id': U + '#site', url: U, name: 'Yunus Kalam', inLanguage: 'en', publisher: { '@id': U + '#yunus' } },
      { '@type': 'ProfilePage', url: U, name: 'Yunus Kalam: CRM and AI solutions', isPartOf: { '@id': U + '#site' }, mainEntity: { '@id': U + '#yunus' } },
      ...projects.filter((p) => p.repo).map((p) => ({ '@type': 'SoftwareSourceCode', name: p.name, description: p.summary, codeRepository: `https://github.com/${c.owner}/${p.repo}`, author: { '@id': U + '#yunus' } }))
    ]
  })
};
const page = read('src/index.html').replace(/\{\{(\w+)\}\}/g, (_, k) => {
  if (!(k in parts)) throw new Error('Unknown placeholder ' + k);
  return parts[k];
});
writeFileSync(at('index.html'), page);

// A case study page for each GitHub project whose portfolio.json has "caseStudy".
const madeBy = '<!-- Built by scripts/build.mjs -->';
for (const f of readdirSync(root)) if (f.endsWith('.html') && read(f).includes(madeBy)) rmSync(at(f));
const studies = projects.filter((p) => p.caseStudy);
for (const p of studies) {
  const url = U + p.id + '.html', title = `${p.name} case study | Yunus Kalam`;
  if (existsSync(at(p.id + '.html'))) throw new Error(`${p.id}.html already exists`);
  const graph = ld({
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'TechArticle', headline: p.name, description: p.summary, url, dateModified: updatedOf(p), inLanguage: 'en', author: { '@type': 'Person', '@id': U + '#yunus', name: 'Yunus Kalam', url: U } },
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Yunus Kalam', item: U }, { '@type': 'ListItem', position: 2, name: p.name, item: url }] }
    ]
  });
  const { results, resultsNote, sections } = p.caseStudy;
  const links = p.links.filter((l) => /^https:/.test(l.url));
  writeFileSync(at(p.id + '.html'), `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  ${madeBy}
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; frame-src 'none'; base-uri 'self'; form-action 'self'">
  <meta name="referrer" content="strict-origin-when-cross-origin">
  <meta name="color-scheme" content="light">
  <meta name="theme-color" content="#FAFBFA">
  <meta name="description" content="${esc(p.summary.length > 160 ? p.summary.slice(0, 157).replace(/\s+\S*$/, '') + '…' : p.summary)}">
  <meta name="author" content="Yunus Kalam">
  <meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="Yunus Kalam">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(p.summary)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${U}og-image.png">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="apple-touch-icon.png">
  <link rel="manifest" href="site.webmanifest">
  <link rel="stylesheet" href="styles.css">
  <script type="application/ld+json">
${graph}
  </script>
</head>
<body>
  <a class="skip" href="#main">Skip to content</a>
  <div class="page">
    <header class="top">
      <a class="name" href="./" aria-label="Yunus Kalam"><span><b>Y</b><i>unus</i></span> <span><b>K</b><i>alam</i></span></a>
      <nav aria-label="Main"><a class="tap" href="./#projects">Projects</a><a class="tap" href="mailto:yunuskalam@gmail.com">Contact</a></nav>
    </header>

    <main id="main" tabindex="-1">
      <section class="case-intro">
        <div>
          <h1>${esc(p.name)}</h1>
          <p>${esc(p.summary)}</p>
        </div>
        <p class="links">${links.map((l, n) => `<a${n ? '' : ' class="solid"'} href="${esc(l.url)}">${esc(l.label)}</a>`).join('')}</p>
      </section>
      ${p.image ? picture(p).replace(/class="shot[^"]*"/, 'class="shot full"').replace(' loading="lazy" decoding="async"', '') : ''}
${results?.length ? `      <section class="results spaced">
        <h2>Results</h2>
        <dl>
${results.map((r) => `          <div><dt>${esc(r.label)}</dt><dd>${esc(r.value)}</dd></div>`).join('\n')}
        </dl>
${resultsNote ? `        <p>${esc(resultsNote)}</p>\n` : ''}      </section>
` : ''}${sections.map((s, n) => `      <section class="case${n ? ' ruled' : ''}">
        <h2>${esc(s.heading)}</h2>
        ${s.steps ? `<ol>${s.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : `<div>${s.text.map((x) => `<p>${esc(x)}</p>`).join('')}</div>`}
      </section>`).join('\n')}
    </main>

    <footer class="case-end">
      <a class="tap" href="./#projects">All projects</a>
      <a class="tap" href="mailto:yunuskalam@gmail.com">yunuskalam@gmail.com</a>
    </footer>
  </div>
</body>
</html>
`);
}

const newest = projects.map(updatedOf).sort().at(-1);
const urls = [['', newest], ['ask-onboarding.html', c.updated], ...studies.map((p) => [p.id + '.html', updatedOf(p)])];
writeFileSync(at('sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(([u, d]) => `  <url><loc>${U}${u}</loc><lastmod>${d}</lastmod></url>`).join('\n')}
</urlset>
`);

const link = (p) => {
  const l = p.links?.[0]?.url;
  return l ? `[${p.name}](${new URL(l, U).href})` : p.name;
};
writeFileSync(at('llms.txt'), `# Yunus Kalam

> CRM and AI Solution Expert. Turns messy CRM data into something people trust.

## Solutions

${c.solutions.map((s) => `- ${s.title}: ${s.summary}`).join('\n')}

## Skills

${c.skills.map((s) => `- ${s.name}: ${s.text}`).join('\n')}

## Projects

${projects.map((p) => `- ${link(p)}: ${p.summary}${p.result ? ' ' + p.result : ''}`).join('\n')}

## Contact

- Email: yunuskalam@gmail.com
- [LinkedIn](https://www.linkedin.com/in/yunuskalam/)
- [GitHub](https://github.com/yunuskalam-ai)
`);

// The project list in README.md, between its two markers.
const cell = (s) => String(s).replace(/[|\[\]<>\\]/g, '\\$&').replace(/\s+/g, ' ');
const table = ['| Project | What it is | Result |', '| --- | --- | --- |', ...projects.map((p) => {
  const l = p.links?.[0]?.url;
  return `| ${l ? `[${cell(p.name)}](${new URL(l, U).href})` : cell(p.name)} | ${cell(p.kind)} | ${cell(p.result || '')} |`;
})].join('\n');
const [start, end] = ['<!-- projects:start -->', '<!-- projects:end -->'];
const readme = read('README.md');
if (!readme.includes(start) || !readme.includes(end)) throw new Error('README.md has lost its project list markers');
writeFileSync(at('README.md'), readme.slice(0, readme.indexOf(start) + start.length) + '\n' + table + '\n' + readme.slice(readme.indexOf(end)));

const files = (dir) => readdirSync(at(dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name).split(path.sep).join('/')]));
const listed = [...readdirSync(root, { withFileTypes: true }).filter((e) => e.isFile() && !e.name.startsWith('.') && !/\.md$|^LICENSE$|^CHECKSUMS\.txt$|\.log$/.test(e.name)).map((e) => e.name), ...['assets', 'fonts', 'images', 'scripts', 'src'].filter((d) => existsSync(at(d))).flatMap(files)].sort();
writeFileSync(at('CHECKSUMS.txt'), listed.map((f) => `${createHash('sha256').update(readFileSync(at(f))).digest('hex')}  ${f}\n`).join(''));
console.log(`Built ${projects.length} projects, ${studies.length} generated case studies.`);
