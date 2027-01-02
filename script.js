(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const ease = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };

  // ---- Opening: scattered records that clean up into the sentence ----
  // [text, the yellow word it ends up in: 0 = CRM, 1 = problem]
  const RAW = [['SALES FORCE', 0], ['ppl dont trust data', 1], ['pipline report', 1], ['hub spot', 0], ['DATA WRONG again', 1], ['salesforce.com', 0], ['sales proces v3 FINAL', 1], ['test the AI ?', 1], ['Pipeline_rpt_copy', 1], ['Sales force (2)', 0], ['chatbot - ask IT', 1], ['data is wrong??', 1], ['Hubspot (dup)', 0], ['who owns this field', 1], ['ask onbording', 1], ['power-bi', 0]];
  const noise = (n) => { const x = Math.sin(n * 91.7 + 4.1) * 43758.5; return x - Math.floor(x); };
  const stage = $('.stage'), slider = $('#clean'), label = $('label[for=clean]'), status = $('#clean-status');
  const words = $$('.word'), hero = $('.hero');
  const bits = RAW.map(([text]) => { const el = document.createElement('span'); el.textContent = text; $('.bits').append(el); return el; });
  let clean = 0, spots = [], wait, frame;

  const measure = () => {
    const box = stage.getBoundingClientRect();
    const ends = words.map((w) => { const r = w.getBoundingClientRect(); return [r.left - box.left, r.top - box.top + 14]; });
    const small = box.width < 700, cols = small ? 2 : 4, cw = box.width / cols, rh = box.height / Math.ceil(RAW.length / cols);
    spots = RAW.map(([, to], n) => ({
      x: Math.min((n % cols) * cw + noise(n + 1) * cw * (small ? 0.04 : 0.26), box.width - bits[n].offsetWidth - 4),
      y: Math.floor(n / cols) * rh + noise(n + 9) * Math.max(0, rh - 36) + 4,
      turn: (noise(n + 21) - 0.5) * (small ? 10 : 20),
      lag: noise(n + 33) * 0.25,
      end: ends[to]
    }));
  };
  const paint = () => {
    const q = clean / 100, done = clean >= 99.5;
    hero.style.setProperty('--ink-a', ease((q - 0.5) / 0.35).toFixed(3));
    hero.style.setProperty('--mark-w', (ease((q - 0.7) / 0.3) * 100).toFixed(1) + '%');
    hero.style.setProperty('--answer-a', ease((q - 0.75) / 0.25).toFixed(3));
    bits.forEach((el, n) => {
      const s = spots[n], m = ease((q - s.lag) / 0.6), gone = ease((m - 0.5) / 0.42);
      el.style.opacity = (1 - gone).toFixed(3);
      el.style.transform = `translate(${(s.x + (s.end[0] - s.x) * m).toFixed(1)}px,${(s.y + (s.end[1] - s.y) * m).toFixed(1)}px) rotate(${(s.turn * (1 - m)).toFixed(2)}deg)`;
    });
    const says = done ? '1 clear sentence' : clean < 1 ? '16 records, 6 duplicates' : 'Cleaning';
    if (status.textContent !== says) {
      status.textContent = says;
      label.textContent = done ? 'Now change the marked words to match yours' : 'Drag to clean this up';
    }
    const spoken = says === 'Cleaning' ? `${Math.round(clean)}% clean` : says;
    if (slider.getAttribute('aria-valuetext') !== spoken) slider.setAttribute('aria-valuetext', spoken);
  };
  const setClean = (v) => { clean = v; slider.value = String(Math.round(v)); paint(); };
  const stopAuto = () => { clearTimeout(wait); cancelAnimationFrame(frame); };
  const finish = () => { if (clean < 100) { stopAuto(); setClean(100); } };
  slider.addEventListener('input', () => { stopAuto(); closeMenus(); clean = Number(slider.value); paint(); });
  slider.addEventListener('pointerdown', stopAuto);

  // ---- The sentence ----
  const slots = $$('.slot'), answers = $$('.answer'), send = $('#send');
  const picked = { tool: 0, pain: 0 };
  const optionsOf = (slot) => $$('.opt', slot);
  function closeMenus() {
    slots.forEach((s) => { $('.menu', s).hidden = true; $('.word', s).setAttribute('aria-expanded', 'false'); });
  }
  const write = () => {
    const [toolSlot, painSlot] = slots;
    const tool = optionsOf(toolSlot)[picked.tool], pain = optionsOf(painSlot)[picked.pain];
    const mailTool = tool.dataset.mail, painText = pain.textContent;
    const [toolWord, painWord] = words;
    toolWord.textContent = tool.textContent;
    painWord.textContent = painText + '.';
    toolWord.setAttribute('aria-label', `Your CRM: ${tool.textContent}. Change it`);
    painWord.setAttribute('aria-label', `What is stuck: ${painText}. Change it`);
    slots.forEach((s) => optionsOf(s).forEach((o, n) => n === picked[s.dataset.slot] ? o.setAttribute('aria-current', 'true') : o.removeAttribute('aria-current')));
    answers.forEach((a, n) => {
      a.classList.toggle('on', n === picked.pain);
      const note = $('.note', a); note.hidden = false; note.textContent = tool.dataset.note;
    });
    $('[data-out=tool]').textContent = mailTool;
    $('[data-out=pain]').textContent = painText;
    send.href = 'mailto:yunuskalam@gmail.com?subject=' + encodeURIComponent('About our CRM') + '&body=' + encodeURIComponent($('.letter').textContent);
  };
  const choosePain = (n) => { picked.pain = n; write(); suggestProject(); };
  slots.forEach((slot) => {
    const word = $('.word', slot), menu = $('.menu', slot);
    word.addEventListener('focus', finish);
    word.addEventListener('click', () => {
      finish();
      const open = menu.hidden;
      closeMenus();
      menu.hidden = !open;
      word.setAttribute('aria-expanded', String(open));
    });
    optionsOf(slot).forEach((o, n) => o.addEventListener('click', () => {
      if (slot.dataset.slot === 'pain') { choosePain(n); pick('a', n); held = null; } else { picked.tool = n; write(); }
      closeMenus();
      word.focus({ preventScroll: true });
      measure(); paint();
    }));
    slot.addEventListener('focusout', (e) => { if (e.relatedTarget && !slot.contains(e.relatedTarget)) closeMenus(); });
    slot.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { closeMenus(); word.focus(); } });
  });
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.slot')) closeMenus(); });

  // ---- Projects: pick one, try it ----
  const projects = $$('.project'), picks = $$('.pick');
  const projectOf = (id) => projects.findIndex((p) => p.id === id);
  $('.index').setAttribute('role', 'tablist');
  picks.forEach((a, n) => {
    a.setAttribute('role', 'tab'); a.id = 'pick-' + projects[n].id; a.setAttribute('aria-controls', projects[n].id);
    projects[n].setAttribute('role', 'tabpanel'); projects[n].setAttribute('aria-labelledby', a.id);
  });
  function openProject(n) {
    projects.forEach((p, i) => p.classList.toggle('on', i === n));
    picks.forEach((a, i) => { a.setAttribute('aria-selected', String(i === n)); a.tabIndex = i === n ? 0 : -1; });
  }
  // The address names the project a visitor picked, so a copied link opens the same one.
  function chooseProject(n, how = 'replaceState') {
    openProject(n);
    const hash = '#' + projects[n].id;
    if (location.hash !== hash) history[how]({ picked: true }, '', hash);
  }
  // Ctrl, Cmd, Shift and Alt open the link somewhere else, so this page must not change.
  const plainClick = (e) => !(e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey);
  // A suggestion leaves a plain address alone, and only corrects one that names another project.
  function suggestProject() {
    const n = projectOf(answers[picked.pain].dataset.proof);
    if (projectOf(location.hash.slice(1)) >= 0) chooseProject(n); else openProject(n);
  }
  picks.forEach((a, n) => {
    a.addEventListener('click', (e) => { if (!plainClick(e)) return; e.preventDefault(); chooseProject(n, 'pushState'); });
    a.addEventListener('keydown', (e) => {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      const to = step ? (n + step + picks.length) % picks.length : e.key === 'Home' ? 0 : e.key === 'End' ? picks.length - 1 : e.key === ' ' ? n : -1;
      if (to < 0) return;
      e.preventDefault(); chooseProject(to); picks[to].focus();
    });
  });
  $$('.fact a').forEach((a) => a.addEventListener('click', (e) => { if (plainClick(e)) openProject(projectOf(a.hash.slice(1))); }));

  const show = (list, n) => list.forEach((el, i) => el.classList.toggle('on', i === n));
  const demos = {
    // Real AES-GCM encryption with a key that never leaves this page.
    async encrypt(box) {
      const note = $('textarea', box), out = $('.cipher', box);
      if (!window.crypto?.subtle) return;
      const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt']);
      let turn = 0;
      const seal = async () => {
        // Padded to blocks of 150 bytes, so the result doesn't give away the exact length.
        const mine = ++turn, bytes = new TextEncoder().encode(note.value);
        const plain = new Uint8Array(Math.max(1, Math.ceil(bytes.length / 150)) * 150);
        plain.set(bytes);
        const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: crypto.getRandomValues(new Uint8Array(12)) }, key, plain);
        if (mine === turn) out.textContent = btoa(String.fromCharCode(...new Uint8Array(sealed)));
      };
      note.addEventListener('input', seal);
      await seal();
    },
    ask(box) {
      const choices = $$('.choice', box), replies = $$('.reply', box);
      choices.forEach((b, n) => b.addEventListener('click', () => { choices.forEach((x, i) => x.setAttribute('aria-pressed', String(i === n))); show(replies, n); }));
    },
    verdict(box) {
      const dial = $('input', box), out = $('output', box), rules = $$('.reply', box);
      const judge = () => {
        out.textContent = '$' + dial.value;
        dial.setAttribute('aria-valuetext', `$${dial.value} per lead`);
        const n = rules.findIndex((r) => Number(dial.value) > Number(r.dataset.over));
        if (!rules[n].classList.contains('on')) show(rules, n);
      };
      dial.addEventListener('input', judge);
      judge();
    },
    rollout(box) {
      const places = $$('.place', box), tally = $('.tally', box);
      const count = () => {
        const live = places.filter((b) => b.getAttribute('aria-pressed') === 'true').length;
        tally.textContent = live === places.length ? tally.dataset.done : `${tally.dataset.start} ${live} of ${places.length} countries.`;
      };
      places.forEach((b) => b.addEventListener('click', () => { b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); count(); }));
      count();
    }
  };
  $$('.live').forEach((box) => demos[box.dataset.live](box));
  const fromHash = () => {
    const n = projectOf(location.hash.slice(1));
    if (n >= 0) { openProject(n); if (!history.state?.picked) $('.projects').scrollIntoView(); }
    else if (!location.hash) suggestProject();
  };
  addEventListener('hashchange', fromHash); // also runs on Back and Forward

  // ---- Map of solutions, skills and projects ----
  const nodes = Object.fromEntries(['a', 'b', 'c'].map((c) => [c, $$(`.node[data-col=${c}]`)]));
  const facts = Object.fromEntries(['a', 'b', 'c'].map((c) => [c, $$(`.fact[data-col=${c}]`)]));
  const edges = (c) => nodes[c].flatMap((el, from) => el.dataset.to.split(' ').filter(Boolean).map((to) => [from, Number(to)]));
  const AB = edges('a'), BC = edges('b');
  const wires = { a: $('[data-wire=a]'), b: $('[data-wire=b]') };
  const lines = {};
  for (const [c, list] of [['a', AB], ['b', BC]]) {
    lines[c] = list.map(() => wires[c].appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'path')));
  }
  const drawWires = () => {
    for (const [c, next, list] of [['a', 'b', AB], ['b', 'c', BC]]) {
      const r = wires[c].getBoundingClientRect();
      if (!r.width) continue;
      const mid = (el) => { const q = el.getBoundingClientRect(); return (q.top + q.height / 2 - r.top).toFixed(1); };
      const x1 = 4, x2 = r.width - 16, xm = (x1 + x2) / 2;
      list.forEach(([from, to], n) => {
        const y1 = mid(nodes[c][from]), y2 = mid(nodes[next][to]);
        lines[c][n].setAttribute('d', `M${x1} ${y1}C${xm} ${y1} ${xm} ${y2} ${x2} ${y2}`);
      });
    }
  };
  let held = null; // a click or Enter holds the choice, so its link can be reached
  let dwell;
  function pick(c, i) {
    const lit = { a: new Set(), b: new Set(), c: new Set() };
    lit[c].add(i);
    if (c === 'a') { AB.forEach(([x, y]) => x === i && lit.b.add(y)); BC.forEach(([x, y]) => lit.b.has(x) && lit.c.add(y)); }
    if (c === 'b') { AB.forEach(([x, y]) => y === i && lit.a.add(x)); BC.forEach(([x, y]) => x === i && lit.c.add(y)); }
    if (c === 'c') { BC.forEach(([x, y]) => y === i && lit.b.add(x)); AB.forEach(([x, y]) => lit.b.has(y) && lit.a.add(x)); }
    for (const col of ['a', 'b', 'c']) {
      nodes[col].forEach((el, n) => {
        const on = col === c && n === i;
        el.classList.toggle('lit', lit[col].has(n));
        el.classList.toggle('picked', on);
        el.setAttribute('aria-pressed', String(on));
      });
      facts[col].forEach((el, n) => el.classList.toggle('on', col === c && n === i));
    }
    AB.forEach(([x, y], n) => lines.a[n].classList.toggle('lit', lit.a.has(x) && lit.b.has(y)));
    BC.forEach(([x, y], n) => lines.b[n].classList.toggle('lit', lit.b.has(x) && lit.c.has(y)));
  }
  for (const c of ['a', 'b', 'c']) nodes[c].forEach((el, n) => {
    el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') dwell = setTimeout(pick, 90, c, n); }); // passing over is not pointing
    el.addEventListener('pointerleave', () => clearTimeout(dwell));
    el.addEventListener('focus', () => { if (!held) pick(c, n); });
    el.addEventListener('click', () => {
      clearTimeout(dwell);
      held = [c, n];
      if (c === 'a') { choosePain(n); measure(); paint(); }
      if (c === 'c') chooseProject(projectOf(el.dataset.project));
      pick(c, n);
    });
  });
  $('.explore').addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !$('.facts').contains(document.activeElement)) pick(...(held || ['a', picked.pain])); });

  // ---- Start ----
  const layout = () => { measure(); paint(); drawWires(); };
  write();
  openProject(projectOf(answers[0].dataset.proof));
  pick('a', 0);
  if (calm.matches) clean = 100;
  slider.value = String(clean);
  layout();
  root.classList.add('ready');
  window.siteReady = true;
  fromHash();
  const ro = new ResizeObserver(layout);
  ro.observe(stage); ro.observe($('.map'));
  document.fonts.ready.then(layout);

  // If nobody touches the slider, it cleans itself up once.
  if (!calm.matches) wait = setTimeout(() => {
    let began;
    const tick = (now) => {
      began ??= now;
      setClean(Math.min(100, (now - began) / 22));
      if (clean < 100) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }, 3000);
})();
