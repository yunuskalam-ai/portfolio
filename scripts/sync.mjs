// Finds this account's public repos that have a portfolio.json file or the topic
// "portfolio", reads the details in each, and writes synced.json plus any screenshots.
// Private repos, forks and archived repos are never used.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { imageSize } from './lib.mjs';

const root = process.env.SITE_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const at = (f) => path.join(root, f);
const api = process.env.GITHUB_API_URL || 'https://api.github.com';
const content = JSON.parse(readFileSync(at('content.json'), 'utf8'));
const before = JSON.parse(readFileSync(at('synced.json'), 'utf8'));
const today = new Date().toISOString().slice(0, 10);
const problems = [];

async function get(url, raw) {
  const headers = { Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'User-Agent': 'portfolio-sync', 'X-GitHub-Api-Version': '2022-11-28' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const r = await fetch(api + url, { headers });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`GitHub answered ${r.status} for ${url}`);
  return raw ? Buffer.from(await r.arrayBuffer()) : r.json();
}

const text = (o, key, max, need) => {
  const v = o[key];
  if (v === undefined || v === null || v === '') { if (need) throw new Error(`"${key}" is missing`); return undefined; }
  if (typeof v !== 'string') throw new Error(`"${key}" must be text`);
  if (v.length > max) throw new Error(`"${key}" is ${v.length} characters; the limit is ${max}`);
  return v.trim();
};
const web = (v, key) => {
  if (!v) return undefined;
  let u; try { u = new URL(v); } catch { throw new Error(`"${key}" is not a web address`); }
  if (u.protocol !== 'https:') throw new Error(`"${key}" must start with https://`);
  return u.href;
};
const list = (v, key) => { if (!Array.isArray(v)) throw new Error(`"${key}" must be a list`); return v; };
const drop = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

function study(cs) {
  if (!cs) return undefined;
  const sections = list(cs.sections, 'caseStudy.sections').map((s) => {
    const heading = text(s, 'heading', 60, true), key = s.steps ? 'steps' : 'text';
    const lines = list(key === 'text' && typeof s.text === 'string' ? [s.text] : s[key], key).map((x) => text({ line: x }, 'line', 900, true));
    return { heading, [key]: lines };
  });
  const results = cs.results && list(cs.results, 'caseStudy.results').map((r) => ({ value: text(r, 'value', 16, true), label: text(r, 'label', 90, true) }));
  return drop({ sections, results, resultsNote: text(cs, 'resultsNote', 240) });
}

async function details(repo, pinned) {
  const file = await get(`/repos/${content.owner}/${repo.name}/contents/portfolio.json`, true);
  let o = {};
  if (file) { try { o = JSON.parse(file.toString('utf8')); } catch (e) { throw new Error('portfolio.json is not valid JSON: ' + e.message); } }
  else if (pinned) return null;
  const known = content.skills.map((s) => s.name);
  const skills = o.skills && list(o.skills, 'skills').flatMap((k) => {
    const hit = known.find((s) => s.toLowerCase() === String(k).toLowerCase());
    if (!hit) problems.push(`${repo.name}: the skill "${k}" is not on the site yet, so it was left out. Add it to "skills" in content.json, or use one of: ${known.join(', ')}.`);
    return hit ? [hit] : [];
  });
  const id = pinned?.id || repo.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const caseStudy = id === 'ask-onboarding' ? undefined : study(o.caseStudy); // that page is written by hand
  const demo = web(o.demo || (pinned ? '' : repo.homepage), 'demo');
  const website = web(o.website, 'website');
  const codeLabel = text(o, 'codeLabel', 24) || 'View code';
  const solution = text(o, 'solution', 80);
  if (solution && !content.solutions.some((s) => s.title.toLowerCase() === solution.toLowerCase())) throw new Error(`"solution" must be one of: ${content.solutions.map((s) => s.title).join(', ')}`);
  const p = {
    name: text(o, 'name', 40) || (pinned ? undefined : repo.name.replace(/[-_]+/g, ' ').replace(/^./, (x) => x.toUpperCase())),
    kind: text(o, 'kind', 48) || (pinned ? undefined : repo.language ? `${repo.language} project` : 'GitHub project'),
    summary: text(o, 'summary', 260) || (pinned ? undefined : text(repo, 'description', 260)),
    claim: text(o, 'claim', 48), result: text(o, 'result', 160), skills, solution, caseStudy,
    links: pinned ? undefined : [caseStudy && { label: 'Read the case study', url: id + '.html' }, demo && { label: 'Open full demo', url: demo }, website && { label: 'Product page', url: website }, { label: codeLabel, url: repo.html_url }].filter(Boolean)
  };
  if (!pinned && !p.summary) throw new Error('add a description to the repo, or a "summary" to portfolio.json');
  if (o.image) {
    if (typeof o.image !== 'string' || o.image.split('/').includes('..')) throw new Error('"image" must be a path inside the repo');
    const data = await get(`/repos/${content.owner}/${repo.name}/contents/${o.image.split('/').map(encodeURIComponent).join('/')}`, true);
    if (!data) throw new Error(`the image ${o.image} is not in the repo`);
    if (data.length > 1_500_000) throw new Error(`the image is ${(data.length / 1e6).toFixed(1)} MB; the limit is 1.5 MB`);
    const { type } = imageSize(data);
    p.image = `images/github/${id}.${type}`;
    p.imageAlt = text(o, 'imageAlt', 200) || `${p.name || pinned.name} screenshot`;
    p.data = data;
  }
  return { id, repo: repo.name, created: repo.created_at.slice(0, 10), ...p };
}

const repos = [];
for (let page = 1; ; page++) {
  const batch = await get(`/users/${content.owner}/repos?type=owner&per_page=100&page=${page}`);
  if (!batch) throw new Error('GitHub account not found');
  repos.push(...batch);
  if (batch.length < 100) break;
}
const usable = repos.filter((r) => !r.private && !r.fork && !r.archived && r.name !== 'portfolio');
if (!usable.length) throw new Error('GitHub returned no public repos, so nothing was changed');
const pins = Object.fromEntries(content.projects.filter((p) => p.repo).map((p) => [p.repo, p]));
const taken = new Set([...content.projects.map((p) => p.id), 'index', '404', 'main', 'write', 'solutions', 'projects', 'clean', 'send']);
const after = { projects: [], overrides: {} }, images = new Map();

for (const repo of usable) {
  const pinned = pins[repo.name];
  // Opt in with the topic or with a portfolio.json file.
  if (!pinned && !repo.topics?.includes('portfolio') && !(await get(`/repos/${content.owner}/${repo.name}/contents/portfolio.json`, true))) continue;
  const old = pinned ? before.overrides[repo.name] : before.projects.find((p) => p.repo === repo.name);
  let next;
  try {
    next = await details(repo, pinned);
    if (next && !pinned && taken.has(next.id)) throw new Error(`the name "${next.id}" is already used on the site`);
  } catch (e) {
    // GitHub trouble stops everything; a mistake in one project keeps its last good version.
    if (/^GitHub answered|fetch failed/.test(e.message)) throw e;
    problems.push(`${repo.name}: ${e.message}.${old ? ' The last working version stays on the site.' : ' It was not added.'}`);
    next = old && { ...old, data: old.image && existsSync(at(old.image)) ? readFileSync(at(old.image)) : undefined };
  }
  if (!next) continue;
  const { data, ...plain } = next;
  if (data) images.set(plain.image, data);
  if (pinned) { delete plain.id; delete plain.repo; delete plain.created; }
  const entry = drop(plain);
  const imageSame = !data || (existsSync(at(entry.image)) && readFileSync(at(entry.image)).equals(data));
  const { updated, ...oldPlain } = old || {};
  delete entry.updated;
  entry.updated = old && imageSame && JSON.stringify(oldPlain) === JSON.stringify(entry) ? updated : today;
  if (pinned) after.overrides[repo.name] = entry;
  else { taken.add(entry.id); after.projects.push(entry); }
}
after.projects.sort((a, b) => b.created.localeCompare(a.created) || a.id.localeCompare(b.id));

rmSync(at('images/github'), { recursive: true, force: true });
if (images.size) mkdirSync(at('images/github'), { recursive: true });
for (const [f, data] of images) writeFileSync(at(f), data);
writeFileSync(at('synced.json'), JSON.stringify(after, null, 2) + '\n');
writeFileSync(at('sync-problems.log'), problems.join('\n') + (problems.length ? '\n' : ''));
console.log(`${after.projects.length} GitHub projects, ${Object.keys(after.overrides).length} updated from their repos, ${problems.length} problems.`);
problems.forEach((p) => console.log('- ' + p));
