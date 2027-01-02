// Tests sync.mjs and build.mjs against a pretend GitHub, in a temporary copy of the site.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const home = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = mkdtempSync(path.join(tmpdir(), 'portfolio-sync-'));
cpSync(home, site, { recursive: true, filter: (f) => !/[\\/](\.git|node_modules)([\\/]|$)/.test(f) });
const shot = readFileSync(path.join(home, 'icon-512.png'));
const repo = (name, extra = {}) => ({ name, private: false, fork: false, archived: false, topics: ['portfolio'], description: 'A plain description.', homepage: '', language: 'Python', html_url: `https://github.com/yunuskalam-ai/${name}`, created_at: '2027-01-05T00:00:00Z', ...extra });
let repos, files, down = false;
const server = createServer((q, r) => {
  if (down) return r.writeHead(500).end();
  const u = new URL(q.url, 'http://x');
  if (u.pathname.endsWith('/repos')) return r.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(repos));
  const body = files[decodeURIComponent(u.pathname).replace(/^\/repos\/yunuskalam-ai\/([^/]+)\/contents\//, '$1:')];
  return body ? r.writeHead(200).end(body) : r.writeHead(404).end();
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const env = { ...process.env, SITE_ROOT: site, GITHUB_API_URL: `http://127.0.0.1:${server.address().port}`, GITHUB_TOKEN: '' };
const run = (f) => new Promise((ok) => execFile(process.execPath, [path.join(home, 'scripts', f)], { env, maxBuffer: 1e8 }, (error, out, err) => ok({ code: error ? 1 : 0, out: out + err })));
const read = (f) => readFileSync(path.join(site, f), 'utf8');
const update = async () => { const s = await run('sync.mjs'); assert.equal(s.code, 0, s.out); const b = await run('build.mjs'); assert.equal(b.code, 0, b.out); return s.out; };

const full = {
  name: 'Lead <Router>', kind: 'Lead scoring for sales teams', summary: 'Scores new leads and sends each one to the right person.', result: 'Tested on 200 sample leads.',
  image: 'docs/shot.png', imageAlt: 'The routing screen', demo: 'https://example.com/demo', website: 'https://example.com/', codeLabel: 'View demo code', skills: ['data quality', 'HubSpot', 'Telepathy'], solution: 'One view of the pipeline',
  caseStudy: { sections: [{ heading: 'The problem', text: ['Leads waited.'] }, { heading: 'How it works', steps: ['Score.', 'Send.'] }], results: [{ value: '200', label: 'sample leads' }] }
};
try {
  repos = [repo('lead-router'), repo('plain-tool', { created_at: '2027-02-01T00:00:00Z' }), repo('secret', { private: true }), repo('copied', { fork: true }), repo('not-marked', { topics: [] }), repo('file-only', { topics: [], created_at: '2026-12-30T00:00:00Z' }), repo('ask-onboarding', { topics: [] }), repo('metricconvene', { topics: [] })];
  files = { 'secret:portfolio.json': '{}', 'file-only:portfolio.json': JSON.stringify({ name: 'File only' }), 'lead-router:portfolio.json': JSON.stringify(full), 'lead-router:docs/shot.png': shot, 'ask-onboarding:portfolio.json': JSON.stringify({ result: 'A newer result.' }), 'metricconvene:portfolio.json': JSON.stringify({ caseStudy: full.caseStudy }) };
  const out = await update();
  let page = read('index.html');
  assert.match(out, /skill "Telepathy" is not on the site/);
  assert.match(page, /Lead &lt;Router&gt;/); assert.doesNotMatch(page, /<Router>/);
  assert.ok(page.indexOf('id="plain-tool"') < page.indexOf('id="lead-router"') && page.indexOf('id="lead-router"') < page.indexOf('id="ask-onboarding"'), 'newest first');
  assert.match(page, /A plain description\./);
  assert.match(page, /id="file-only"/);
  assert.match(page, /href="https:\/\/example\.com\/">Product page<\/a><a href="[^"]+lead-router">View demo code</);
  for (const hidden of ['secret', 'copied', 'not-marked']) assert.ok(!page.includes(hidden), hidden + ' must stay off the site');
  assert.match(page, /A newer result\./);
  assert.match(page, /data-proof="lead-router"/);
  assert.ok(existsSync(path.join(site, 'images/github/lead-router.png')));
  assert.match(read('lead-router.html'), /How it works/);
  assert.match(read('metricconvene.html'), /Product page/); assert.match(page, /href="metricconvene\.html">Read the case study/);
  assert.match(read('sitemap.xml'), /lead-router\.html/); assert.match(read('llms.txt'), /plain-tool|Plain tool/);
  assert.match(read('README.md'), /\[Lead \\<Router\\>\]\(.*lead-router\.html\) \| Lead scoring/);
  const browser = await run('e2e.mjs');
  assert.equal(browser.code, 0, 'browser tests with new projects: ' + browser.out.split('\n').filter((l, n, a) => /FAIL|Error/.test(l) || /FAIL/.test(a[n + 1] || '')).join('\n'));

  const settled = read('synced.json') + page;
  await update();
  assert.equal(read('synced.json') + read('index.html'), settled, 'no change means no difference');

  files['lead-router:portfolio.json'] = '{ broken';
  assert.match(await update(), /not valid JSON.*last working version stays/);
  assert.match(read('index.html'), /Lead &lt;Router&gt;/); assert.ok(existsSync(path.join(site, 'images/github/lead-router.png')));
  files['lead-router:portfolio.json'] = JSON.stringify({ ...full, demo: 'javascript:alert(1)' });
  assert.match(await update(), /must start with https/);
  assert.doesNotMatch(read('index.html'), /javascript:/);

  down = true;
  const kept = read('synced.json');
  assert.equal((await run('sync.mjs')).code, 1, 'GitHub trouble stops the run');
  assert.equal(read('synced.json'), kept);
  down = false;

  repos = repos.filter((r) => r.name === 'ask-onboarding'); files = {};
  await update();
  assert.ok(!read('index.html').includes('lead-router') && !existsSync(path.join(site, 'lead-router.html')) && !existsSync(path.join(site, 'images/github')), 'unmarked projects leave the site');
  console.log('Sync tests passed.');
} finally {
  server.close();
  if (process.env.KEEP) console.log(site); else rmSync(site, { recursive: true, force: true });
}
