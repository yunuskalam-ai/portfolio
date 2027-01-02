import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, readdir, rm, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import net from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = process.env.SITE_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const load = async (file) => JSON.parse(await readFile(path.join(root, file), 'utf8'));
const content = await load('content.json');
const synced = await load('synced.json');
const projects = [...synced.projects, ...content.projects.map((p) => ({ ...p, ...(synced.overrides[p.repo] || {}) }))];
const pages = (await readdir(root)).filter((f) => f.endsWith('.html') && f !== 'index.html').map((f) => '/' + f);
const browserCandidates = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser'
].filter(Boolean);
const browser = browserCandidates.find((candidate) => existsSync(candidate));

if (!browser) {
  console.error('No Chromium browser found. Set CHROME_PATH to Chrome, Edge, or Chromium.');
  process.exit(1);
}

const mimeTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.xml': 'application/xml; charset=utf-8'
};

const results = [];
const exceptions = [];

function record(name, pass, details = '') {
  results.push({ name, status: pass ? 'PASS' : 'FAIL', details });
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      server.close(() => resolve(port));
    });
  });
}

async function waitFor(check, timeout = 10000, interval = 100) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    try {
      const value = await check();
      if (value) return value;
    } catch {
      // Keep polling until the timeout.
    }
    await new Promise((resolve) => setTimeout(resolve, interval));
  }
  throw new Error('Timed out waiting for condition');
}

const server = createServer(async (request, response) => {
  try {
    const requestUrl = new URL(request.url, 'http://127.0.0.1');
    let pathname = decodeURIComponent(requestUrl.pathname);
    // GitHub Pages serves the site under /portfolio/, which 404.html links to.
    pathname = pathname.replace(/^\/portfolio(?=\/)/, '');
    if (pathname.endsWith('/')) pathname += 'index.html';
    const filePath = path.resolve(root, `.${pathname}`);
    if (!filePath.startsWith(root)) {
      response.writeHead(403).end('Forbidden');
      return;
    }
    const info = await stat(filePath);
    if (info.isDirectory()) {
      response.writeHead(302, { Location: `${pathname}/` }).end();
      return;
    }
    const body = await readFile(filePath);
    response.writeHead(200, {
      'Content-Type': mimeTypes[path.extname(filePath)] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    response.end(body);
  } catch {
    response.writeHead(404).end('Not found');
  }
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const baseUrl = `http://127.0.0.1:${server.address().port}`;
const debugPort = await getFreePort();
const userDataDir = await mkdtemp(path.join(tmpdir(), 'portfolio-e2e-'));
const browserProcess = spawn(browser, [
  '--headless=new',
  ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []),
  '--disable-gpu',
  // Servers have no mouse, so say there is one; otherwise hover styles never apply.
  '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4',
  '--no-first-run',
  '--no-default-browser-check',
  `--remote-debugging-port=${debugPort}`,
  `--user-data-dir=${userDataDir}`,
  '--window-size=1440,900',
  'about:blank'
], { stdio: 'ignore' });

let socket;
let sessionId;

try {
  const version = await waitFor(async () => {
    const response = await fetch(`http://127.0.0.1:${debugPort}/json/version`);
    return response.ok ? response.json() : null;
  });

  socket = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });

  let nextId = 1;
  const pending = new Map();

  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.method === 'Runtime.exceptionThrown') {
      exceptions.push(message.params.exceptionDetails.text || 'Runtime exception');
    }
    if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
      exceptions.push(message.params.entry.text + ' ' + (message.params.entry.url || ''));
    }
    if (message.method === 'Network.requestWillBeSent' && /^https?:/.test(message.params.request.url) && !message.params.request.url.startsWith(baseUrl)) {
      exceptions.push('Outside request: ' + message.params.request.url);
    }
    if (!message.id) return;
    const waiter = pending.get(message.id);
    if (!waiter) return;
    pending.delete(message.id);
    if (message.error) {
      waiter.reject(new Error(message.error.message));
    } else {
      waiter.resolve(message.result);
    }
  };

  function send(method, params = {}, targetSessionId) {
    const id = nextId++;
    const payload = { id, method, params };
    if (targetSessionId) payload.sessionId = targetSessionId;
    socket.send(JSON.stringify(payload));
    return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
  }

  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const attached = await send('Target.attachToTarget', { targetId, flatten: true });
  sessionId = attached.sessionId;
  const cdp = (method, params = {}) => send(method, params, sessionId);

  await cdp('Page.enable');
  await cdp('Runtime.enable');
  await cdp('Network.enable');
  await cdp('Log.enable');
  await cdp('Network.setCacheDisabled', { cacheDisabled: true });
  async function evaluate(expression) {
    const result = await cdp('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.text || 'Evaluation failed');
    }
    return result.result.value;
  }

  async function navigate(pathname) {
    await cdp('Page.navigate', { url: `${baseUrl}${pathname}` });
    await waitFor(() => evaluate('document.readyState === "complete" && !!document.querySelector("h1")'));
    await new Promise((resolve) => setTimeout(resolve, 120));
  }

  async function setViewport(width, height) {
    await cdp('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      screenWidth: width,
      screenHeight: height,
      deviceScaleFactor: 1,
      mobile: width < 600
    });
  }

  const $ = (selector) => `document.querySelector(${JSON.stringify(selector)})`;
  const settle = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));
  const text = (selector) => evaluate(`${$(selector)}.textContent.trim()`);
  const overflow = () => evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth');

  async function centre(selector) {
    await evaluate(`${$(selector)}.scrollIntoView({ block: 'center', behavior: 'instant' })`);
    await settle(60);
    return evaluate(`(() => { const r = ${$(selector)}.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, left: r.left, right: r.right }; })()`);
  }
  const mouse = (type, x, y, extra = {}) => cdp('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, ...extra });
  async function click(selector) {
    const { x, y } = await centre(selector);
    await mouse('mouseMoved', x, y, { button: 'none' });
    await mouse('mousePressed', x, y);
    await mouse('mouseReleased', x, y);
    await settle();
  }
  async function key(name, code, extra = {}) {
    await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: name, code: name, windowsVirtualKeyCode: code, ...extra });
    await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code: name, windowsVirtualKeyCode: code });
    await settle(120);
  }
  const motion = (value) => cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value }] });
  const openProjects = () => evaluate("[...document.querySelectorAll('.project')].filter((p) => getComputedStyle(p).display !== 'none').map((p) => p.id).join()");

  const viewports = [
    { width: 1440, height: 900, label: 'desktop' },
    { width: 1024, height: 768, label: 'laptop' },
    { width: 768, height: 1024, label: 'tablet' },
    { width: 390, height: 844, label: 'phone' },
    { width: 320, height: 640, label: 'small phone' }
  ];

  // Layout, with every sentence and both menus open at each width.
  await motion('reduce');
  for (const { width, height, label } of viewports) {
    await setViewport(width, height);
    for (const page of ['/', ...pages]) {
      await navigate(page);
      const extra = await overflow();
      const h1 = await evaluate("document.querySelectorAll('h1').length");
      record(`${page} fits ${width}px (${label}) with one h1`, extra <= 0 && h1 === 1, `overflow=${extra}, h1=${h1}`);
    }
    await navigate('/');
    const spill = await evaluate(`(() => {
      const bad = [];
      const off = (what, el) => { const r = el.getBoundingClientRect(); if (r.left < -0.5 || r.right > innerWidth + 0.5) bad.push(what + ' ' + Math.round(r.left) + '-' + Math.round(r.right)); };
      const [tool, pain] = document.querySelectorAll('.slot');
      for (let t = 0; t < ${content.tools.length}; t++) for (let p = 0; p < ${content.solutions.length}; p++) {
        tool.querySelectorAll('.opt')[t].click(); pain.querySelectorAll('.opt')[p].click();
        for (const slot of [tool, pain]) { off('word ' + t + p, slot.querySelector('.word')); slot.querySelector('.word').click(); off('menu ' + t + p, slot.querySelector('.menu')); slot.querySelector('.word').click(); }
        if (document.documentElement.scrollWidth > innerWidth) bad.push('page ' + t + p);
      }
      return bad;
    })()`);
    record(`Every sentence and its menus fit ${width}px`, spill.length === 0, spill.join('; '));
  }

  // Reduced motion starts clean.
  await setViewport(1440, 900);
  await navigate('/');
  record('Reduced motion starts on the clean sentence', (await text('#clean-status')) === '1 clear sentence');
  await motion('no-preference');

  // Opening.
  await navigate('/');
  record('Opening starts messy', (await text('#clean-status')) === '16 records, 6 duplicates');
  const bar = await centre('#clean');
  await mouse('mousePressed', bar.left + 24, bar.y);
  await mouse('mouseMoved', bar.x, bar.y, { buttons: 1 });
  await settle(80);
  const half = await text('#clean-status');
  await mouse('mouseMoved', bar.right - 2, bar.y, { buttons: 1 });
  await mouse('mouseReleased', bar.right - 2, bar.y);
  await settle(80);
  const dragged = await evaluate(`({ status: ${$('#clean-status')}.textContent, left: [...document.querySelectorAll('.bits span')].filter((b) => Number(b.style.opacity) > 0.02).length, ink: getComputedStyle(${$('.hero')}).getPropertyValue('--ink-a').trim() })`);
  record('Dragging the slider turns the mess into the sentence', half === 'Cleaning' && dragged.status === '1 clear sentence' && dragged.left === 0 && Number(dragged.ink) === 1, `${half} / ${JSON.stringify(dragged)}`);
  await navigate('/');
  await settle(3000 + 2200 + 900);
  record('An untouched opening cleans itself up', (await text('#clean-status')) === '1 clear sentence');
  await navigate('/');
  await evaluate(`${$('#clean')}.focus()`);
  await key('End', 35);
  record('The slider works from the keyboard', (await text('#clean-status')) === '1 clear sentence');

  // Sentence.
  await click('[data-slot=tool] .word');
  await click('[data-slot=tool] .opt:nth-child(3)');
  await click('[data-slot=pain] .word');
  await click('[data-slot=pain] .opt:nth-child(4)');
  const said = await evaluate(`({
    sentence: [...document.querySelectorAll('.word')].map((w) => w.textContent).join(' | '),
    answer: ${$('.answer.on h2')}.textContent, note: ${$('.answer.on .note')}.textContent,
    letter: ${$('.letter')}.textContent, mail: decodeURIComponent(${$('#send')}.href),
    fact: ${$('.fact.on strong')}.textContent, open: [...document.querySelectorAll('.menu')].filter((m) => !m.hidden).length
  })`);
  const [tool, solution] = [content.tools[2], content.solutions[3]];
  const inEmail = `${tool.inEmail || tool.name}, but ${solution.problem}`;
  record('Changing the yellow words updates the answer, map and email',
    said.sentence === `${tool.name} | ${solution.problem}.` && said.answer === solution.title && said.fact === said.answer &&
    said.note === tool.note && said.letter.includes(inEmail + '. Can we talk') &&
    said.mail.includes(inEmail) && said.open === 0, JSON.stringify(said));
  const proof = (n) => evaluate(`document.querySelectorAll('.answer')[${n}].dataset.proof`);
  record('The matching project opens', (await openProjects()) === (await proof(3)), await openProjects());
  await click('[data-slot=tool] .word');
  await key('Escape', 27);
  record('Escape closes a menu and keeps focus', await evaluate(`${$('[data-slot=tool] .menu')}.hidden && document.activeElement === ${$('[data-slot=tool] .word')}`));
  await key('Enter', 13, { text: '\r' });
  await key('Tab', 9);
  await key('Enter', 13, { text: '\r' });
  record('The sentence can be changed from the keyboard', (await text('[data-slot=tool] .word')) === content.tools[0].name, await text('[data-slot=tool] .word'));

  // Map.
  const node = await centre('.col-b li:nth-child(4) .node');
  await mouse('mouseMoved', node.x, node.y, { button: 'none' });
  await settle();
  const hovered = await evaluate(`({ fact: ${$('.fact.on strong')}.textContent, lit: [...document.querySelectorAll('.node.lit')].map((n) => n.textContent) })`);
  const aimed = content.skills[3].name;
  const joined = [...content.solutions.filter((s) => s.skills.includes(aimed)).map((s) => s.title), aimed, ...projects.filter((p) => p.skills?.includes(aimed)).map((p) => p.name)];
  record('Pointing at a skill lights what it connects to', hovered.fact === aimed && hovered.lit.join() === joined.join(), JSON.stringify(hovered));
  await click('.col-a li:nth-child(2) .node');
  record('Clicking a solution rewrites the sentence and opens its project',
    (await text('[data-slot=pain] .word')) === content.solutions[1].problem + '.' && (await openProjects()) === (await proof(1)), await openProjects());
  const loose = await evaluate(`(() => {
    const bad = [];
    for (const [c, next] of [['a', 'b'], ['b', 'c']]) {
      const box = document.querySelector('[data-wire=' + c + ']').getBoundingClientRect();
      const mids = (col) => [...document.querySelectorAll('.node[data-col=' + col + ']')].map((n) => { const r = n.getBoundingClientRect(); return r.top + r.height / 2 - box.top; });
      const near = (y, list) => list.some((m) => Math.abs(m - y) < 1.5);
      document.querySelectorAll('[data-wire=' + c + '] path').forEach((p) => { const n = p.getAttribute('d').match(/-?[\\d.]+/g).map(Number); if (!near(n[1], mids(c)) || !near(n[7], mids(next))) bad.push(p.getAttribute('d')); });
    }
    return bad;
  })()`);
  record('Every line meets the words it joins', loose.length === 0, loose.join('; '));

  // Projects.
  const other = projects.find((p) => p.id !== projects.at(-1).id && p.id !== 'daraz-salesforce').id;
  await click(`#pick-${other}`);
  const second = await openProjects();
  await key('ArrowDown', 40);
  const third = await openProjects();
  const next = projects[(projects.findIndex((p) => p.id === other) + 1) % projects.length].id;
  record('Projects show one at a time, by click and by arrow key', second === other && third === next && (await evaluate('document.activeElement.id')) === 'pick-' + next, `${second} / ${third}`);

  // The parts visitors can try.
  const lives = Object.entries(content.live).filter(([id]) => projects.some((p) => p.id === id));
  for (const [id, live] of lives) {
    await click('#pick-' + id);
    await settle(700);
    const box = `#${id} .live`;
    if (live.type === 'encrypt') {
      const first = await text(`${box} .cipher`);
      await click(`${box} textarea`);
      await cdp('Input.insertText', { text: 'plain words' });
      await settle();
      const then = await text(`${box} .cipher`);
      record(`${id}: typing changes the encrypted text, which never shows the note`, first.length > 150 && then.length > 150 && first !== then && !then.includes('plain'), then.slice(0, 40));
    }
    if (live.type === 'ask') {
      await click(`${box} .choice:last-child`);
      const last = live.items.at(-1);
      record(`${id}: picking a question shows its answer and passage`, (await text(`${box} .reply.on .big`)) === last.answer && (await text(`${box} .reply.on mark`)) === last.passage.find((t) => t[0] === '*').slice(1));
    }
    if (live.type === 'verdict') {
      const seen = [];
      for (const cost of [5, 14, 15, 20, 26, 27, 40, 41, 60]) {
        await evaluate(`(() => { const d = ${$(box + ' input')}; d.value = ${cost}; d.dispatchEvent(new Event('input')); })()`);
        seen.push(await text(`${box} .reply.on mark`));
      }
      record(`${id}: the verdict follows the rules at every limit`, seen.join() === 'Scale,Scale,Keep,Keep,Keep,Fix,Fix,Cut,Cut', seen.join());
    }
    if (live.type === 'rollout') {
      const before = await text(`${box} .tally`);
      const count = projects.find((p) => p.id === id).list.length;
      for (let n = 2; n <= count; n++) await click(`${box} .place:nth-child(${n})`);
      record(`${id}: pressing every country finishes the rollout`, before !== live.done && (await text(`${box} .tally`)) === live.done, before);
    }
  }
  // A copied address must open the project that was on screen.
  const state = () => evaluate("JSON.stringify([location.hash, document.querySelector('.pick[aria-selected=true]').id, [...document.querySelectorAll('.project')].filter((p) => getComputedStyle(p).display !== 'none').map((p) => p.id).join()])");
  const agrees = async (id, hash = '#' + id) => (await state()) === JSON.stringify([hash, 'pick-' + id, id]);
  const shared = [];
  await navigate('/');
  const suggested = await proof(0);
  if (!(await agrees(suggested, ''))) shared.push('fresh page: ' + await state());
  await click('[data-slot=pain] .word');
  await click('[data-slot=pain] .opt:nth-child(4)');
  if (!(await agrees(await proof(3), ''))) shared.push('a suggestion changed a plain address: ' + await state());
  const trail = [...projects].reverse().map((p) => p.id);
  for (const id of trail) {
    await click('#pick-' + id);
    if (!(await agrees(id))) shared.push('picked ' + id + ': ' + await state());
    await cdp('Page.reload');
    await settle(900);
    if (!(await agrees(id))) shared.push('reloaded ' + id + ': ' + await state());
  }
  for (const id of trail.slice(0, -1).reverse()) { await evaluate('history.back()'); await settle(500); if (!(await agrees(id))) shared.push('back to ' + id + ': ' + await state()); }
  for (const id of trail.slice(1)) { await evaluate('history.forward()'); await settle(500); if (!(await agrees(id))) shared.push('forward to ' + id + ': ' + await state()); }
  await evaluate(`${$('#pick-' + trail.at(-1))}.focus()`);
  await key('End', 35);
  if (!(await agrees(projects.at(-1).id))) shared.push('End key: ' + await state());
  await navigate('/#' + projects[0].id);
  await click('[data-slot=pain] .word');
  await click('[data-slot=pain] .opt:nth-child(4)');
  if (!(await agrees(await proof(3)))) shared.push('a suggestion left an old address: ' + await state());
  record('The address always names the open project: pick, reload, Back, Forward and keyboard', shared.length === 0, shared.join('; '));

  // From every project in the map to its link, with no click first.
  const unreached = [];
  const linked = projects.filter((p) => p.skills?.length);
  for (const [n, p] of linked.entries()) {
    await navigate('/');
    await centre('.explore');
    const from = await evaluate(`(() => { const r = document.querySelector('.col-c li:nth-child(${n + 1}) .node').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    await mouse('mouseMoved', from.x, from.y, { button: 'none' });
    await settle(400);
    const to = await evaluate(`(() => { const r = document.querySelector('.fact.on a')?.getBoundingClientRect(); return r && { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    if (!to) { unreached.push(p.id + ' has no link'); continue; }
    for (let k = 1; k <= 6; k++) await mouse('mouseMoved', from.x + (to.x - from.x) * k / 6, from.y + (to.y - from.y) * k / 6, { button: 'none' });
    await settle(400);
    await mouse('mousePressed', to.x, to.y); await mouse('mouseReleased', to.x, to.y);
    await settle(500);
    if (!(await agrees(p.id))) unreached.push(p.id + ' by mouse: ' + await state());
    await navigate('/');
    await evaluate(`document.querySelector('.col-c li:nth-child(${n + 1}) .node').focus()`);
    await key('Enter', 13, { text: '\r' });
    for (let k = n; k < linked.length; k++) await key('Tab', 9);
    const on = await evaluate("document.activeElement.closest('.fact') ? document.activeElement.hash : document.activeElement.textContent");
    if (on !== '#' + p.id) unreached.push(p.id + ' by keyboard: ' + on);
  }
  record('“See the project” can be reached from every project in the map, by mouse and keyboard', unreached.length === 0, unreached.join('; '));

  // Opening a link in a new tab must leave this one alone.
  const strayed = [];
  const tabs = async () => (await cdp('Target.getTargets')).targetInfos.filter((t) => t.type === 'page');
  const aim = linked[0], stay = projects.findLast((p) => p.id !== aim.id); // a project without skills is not in the map
  for (const width of [1440, 1024]) {
    await setViewport(width, 900);
    await navigate('/');
    await click('#pick-' + stay.id);
    await centre('.explore');
    const at = (sel) => evaluate(`(() => { const r = document.querySelector('${sel}').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    const from = await at('.col-c li:nth-child(1) .node');
    await mouse('mouseMoved', from.x, from.y, { button: 'none' });
    await settle(400);
    for (const what of ['.fact.on a', '#pick-' + aim.id]) {
      if (what[0] === '#') await centre(what);
      const to = await at(what), before = (await tabs()).map((t) => t.targetId);
      await mouse('mouseMoved', to.x, to.y, { button: 'none' });
      await mouse('mousePressed', to.x, to.y, { modifiers: 2 });
      await mouse('mouseReleased', to.x, to.y, { modifiers: 2 });
      await settle(900);
      const opened = (await tabs()).filter((t) => !before.includes(t.targetId));
      if (opened.length !== 1 || !opened[0].url.endsWith('#' + aim.id)) strayed.push(`${width} ${what} opened ${opened.map((t) => t.url)}`);
      if (!(await agrees(stay.id))) strayed.push(`${width} ${what} changed this tab: ${await state()}`);
      for (const t of opened) await cdp('Target.closeTarget', { targetId: t.targetId });
    }
    // Cmd on a Mac, Shift for a new window, Alt to download: only our own handler is under test, so the browser's part is stopped.
    for (const held of ['metaKey', 'shiftKey', 'altKey']) for (const what of ['.fact a[href="#' + aim.id + '"]', '#pick-' + aim.id]) {
      await evaluate(`(() => { addEventListener('click', (e) => e.preventDefault(), { once: true }); document.querySelector('${what}').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ${held}: true })); })()`);
      if (!(await agrees(stay.id))) strayed.push(`${width} ${held} ${what}: ${await state()}`);
    }
  }
  await setViewport(1440, 900);
  record('Opening a project in a new tab leaves this tab as it was', strayed.length === 0, strayed.join('; '));

  // The demo encrypts all of the note, in any script.
  const short = [];
  await navigate('/');
  for (const [id] of lives.filter(([, l]) => l.type === 'encrypt')) for (const one of ['a', 'ش', '界', '🔒']) {
    const sizes = await evaluate(`(async () => {
      const t = document.querySelector('#${id} textarea'), out = document.querySelector('#${id} .cipher');
      t.value = ${JSON.stringify(one)}.repeat(t.maxLength / ${one.length});
      t.dispatchEvent(new Event('input'));
      await new Promise((r) => setTimeout(r, 150));
      return [new TextEncoder().encode(t.value).length, atob(out.textContent).length - 16];
    })()`);
    if (sizes[1] < sizes[0]) short.push(one + ' ' + sizes);
  }
  record('The encryption demo uses the whole note in English, Urdu, Chinese and emoji', short.length === 0, short.join('; '));

  await motion('reduce');
  await navigate('/');
  await evaluate(`${$('#clean')}.focus()`);
  const spoken = [];
  const say = async () => spoken.push(await evaluate(`${$('#clean')}.getAttribute('aria-valuetext')`));
  await key('Home', 36); await say();
  await key('ArrowRight', 39); await say();
  await key('PageUp', 33); await say();
  await key('End', 35); await say();
  record('The slider tells screen readers how far it is', spoken.join() === '16 records, 6 duplicates,1% clean,11% clean,1 clear sentence', spoken.join());

  // Paper.
  const unprinted = [];
  await cdp('Emulation.setEmulatedMedia', { media: 'print' });
  for (const p of projects) {
    await navigate('/#' + p.id);
    const sheet = await evaluate(`(() => {
      const seen = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
      return { projects: [...document.querySelectorAll('.project h3')].filter(seen).length, links: [...document.querySelectorAll('.copy .links a')].filter((a) => !seen(a)).length, demos: [...document.querySelectorAll('.live')].filter(seen).length, ink: getComputedStyle(document.querySelector('.sentence')).color };
    })()`);
    if (sheet.projects !== projects.length || sheet.links || sheet.demos || sheet.ink !== 'rgb(16, 19, 18)') unprinted.push(p.id + JSON.stringify(sheet));
  }
  await cdp('Emulation.setEmulatedMedia', { media: '' });
  await motion('no-preference');
  record('Printing shows every project, whichever is open', unprinted.length === 0, unprinted.join('; '));

  // Phones: every project name on screen, and a shortcut to them.
  const hidden = [];
  for (const width of [320, 390]) {
    await setViewport(width, 844);
    await navigate('/');
    await click('.top a[href="#projects"]');
    await settle(900);
    hidden.push(...(await evaluate(`[...document.querySelectorAll('#projects h2, .pickname')].filter((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight; }).map((e) => innerWidth + ' ' + e.textContent)`)));
  }
  record('On a phone, the Projects link shows every project name at once', hidden.length === 0, hidden.join('; '));
  await setViewport(1440, 900);
  await navigate('/');
  await settle();

  const mark = () => evaluate(`(() => { const a = document.querySelector('.name'), r = a.getBoundingClientRect(), i = a.querySelector('i'); return { says: a.textContent.trim(), label: a.getAttribute('aria-label'), w: Math.round(r.width), h: Math.round(r.height), x: r.x + r.width - 8, y: r.y + 14, clip: getComputedStyle(i).clipPath }; })()`);
  const resting = await mark();
  await mouse('mouseMoved', resting.x, resting.y, { button: 'none' });
  await settle(600);
  const folded = await mark();
  await mouse('mouseMoved', 700, 400, { button: 'none' });
  await settle(600);
  record('The name folds to YK when pointed at, without moving anything, and opens again', resting.says === 'Yunus Kalam' && resting.label === resting.says && resting.h >= 44 && folded.w === resting.w && /100%/.test(folded.clip) && !/100%/.test(resting.clip) && (await mark()).clip === resting.clip, JSON.stringify({ resting, folded }));

  const spills = [];
  await motion('reduce');
  for (const { width, height } of viewports) {
    await setViewport(width, height);
    await navigate('/');
    spills.push(...(await evaluate(`(() => {
      const bad = [];
      document.querySelectorAll('.pick').forEach((a) => {
        a.click();
        const p = document.querySelector('.project.on');
        const press = [...p.querySelectorAll('.choice, .place')];
        for (const b of [null, ...press]) {
          b?.click();
          p.querySelectorAll('h3, .live, .live *, .copy, .copy a').forEach((el) => { const r = el.getBoundingClientRect(); if (r.width && (r.right > innerWidth + 0.5 || r.left < -0.5)) bad.push(innerWidth + ' ' + p.id + ' ' + (el.className || el.tagName)); });
          if (document.documentElement.scrollWidth > innerWidth) bad.push(innerWidth + ' page ' + p.id);
        }
      });
      return [...new Set(bad)];
    })()`)));
  }
  await motion('no-preference');
  await setViewport(1440, 900);
  record('Every project and its demo fit all screen sizes', spills.length === 0, spills.join('; '));
  await navigate('/ask-onboarding.html');
  await click('.case-end a');
  await waitFor(() => evaluate("location.hash === '#metricconvene' && window.siteReady === true"));
  await settle(400);
  record('The case study leads to the next project, opened', (await openProjects()) === 'metricconvene');

  // Touch.
  await setViewport(390, 844);
  await navigate('/');
  await cdp('Emulation.setTouchEmulationEnabled', { enabled: true });
  const tapAt = await centre('.col-b li:nth-child(7) .node');
  await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: tapAt.x, y: tapAt.y }] });
  await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await settle(400);
  const tapped = await evaluate(`(() => { const r = ${$('.fact.on')}.getBoundingClientRect(); return { fact: ${$('.fact.on strong')}.textContent, seen: r.top >= 0 && r.bottom <= innerHeight }; })()`);
  record('On a phone, tapping a skill shows its explanation on screen', tapped.fact === content.skills[6].name && tapped.seen, JSON.stringify(tapped));
  await cdp('Emulation.setTouchEmulationEnabled', { enabled: false });

  // Search engines and visitors without JavaScript get everything.
  await setViewport(1440, 900);
  await cdp('Emulation.setScriptExecutionDisabled', { value: true });
  await cdp('Page.navigate', { url: `${baseUrl}/` });
  await settle(900);
  const plain = await evaluate(`(() => {
    const seen = (el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true });
    return { unseen: [...document.querySelectorAll('.answer, .fact, .project, .reply')].filter((e) => !seen(e)).length, projects: document.querySelectorAll('.project').length, slider: seen(document.querySelector('#clean')), letter: document.querySelector('.letter').textContent, mail: new URL(document.querySelector('#send').href).searchParams.get('body') };
  })()`);
  await cdp('Emulation.setScriptExecutionDisabled', { value: false });
  record('Without JavaScript the email still holds the message', plain.mail === plain.letter && plain.mail.length > 40, plain.mail);
  record('Without JavaScript all content is visible', plain.unseen === 0 && plain.projects === projects.length && !plain.slider, JSON.stringify(plain));

  // Markup, links and metadata.
  for (const page of ['/', ...pages.filter((p) => p !== '/404.html')]) {
    await navigate(page);
    const audit = await evaluate(`(() => {
      const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
      const name = (e) => e.textContent.trim() || e.getAttribute('aria-label');
      return {
        duplicateIds: ids.filter((id, n) => ids.indexOf(id) !== n),
        nameless: [...document.querySelectorAll('a[href],button')].filter((e) => !name(e)).length,
        images: [...document.images].filter((i) => !i.alt || !i.getAttribute('width')).length,
        skip: !!document.querySelector('.skip'), canonical: document.querySelector('link[rel=canonical]')?.href,
        description: document.querySelector('meta[name=description]').content.length,
        json: [...document.querySelectorAll('script[type="application/ld+json"]')].every((s) => !!JSON.parse(s.textContent)['@graph'])
      };
    })()`);
    record(`${page} has clean markup and metadata`, !audit.duplicateIds.length && !audit.nameless && !audit.images && audit.skip && /^https:/.test(audit.canonical) && audit.description <= 160 && audit.json, JSON.stringify(audit));
    const local = await evaluate("[...new Set([...document.querySelectorAll('a[href],link[href],img[src],script[src]')].map((e) => e.href || e.src).filter((u) => u.startsWith(location.origin)))]");
    const broken = [];
    for (const url of local) {
      const reply = await fetch(url), part = new URL(url).hash.slice(1);
      if (reply.status !== 200) broken.push(url);
      else if (part && !(await reply.text()).includes(`id="${part}"`)) broken.push(url + ' points at a missing part of the page');
    }
    record(`${page} has no broken local links`, broken.length === 0, broken.join());
  }

  record('No errors, blocked resources or outside requests', exceptions.length === 0, JSON.stringify([...new Set(exceptions)]));

  const failed = results.filter((result) => result.status === 'FAIL');
  console.log(JSON.stringify({
    baseUrl,
    browser,
    viewports: viewports.map(({ width, height, label }) => ({ width, height, label })),
    passed: results.length - failed.length,
    failed: failed.length,
    results
  }, null, 2));

  if (failed.length > 0) process.exitCode = 1;
} catch (error) {
  console.error(error.stack || error.message);
  process.exitCode = 1;
} finally {
  if (socket) socket.close();
  browserProcess.kill('SIGKILL');
  await new Promise((resolve) => {
    const timer = setTimeout(resolve, 2000);
    browserProcess.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
  });
  server.closeAllConnections?.();
  await new Promise((resolve) => server.close(resolve));
  await rm(userDataDir, { recursive: true, force: true }).catch(() => {});
}
