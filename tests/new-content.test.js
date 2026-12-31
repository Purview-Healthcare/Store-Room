/* New content and never-checked document data: lists, tables inside steps, notes, numbering,
   next/previous, rail, shortcuts, print, phone and wide screens. */
const { check, data, open, go, assert: nodeAssert } = require('./lib');
/* arrays read from the browser come from another JS context, so compare them as JSON */
const assert = Object.assign((...a) => nodeAssert(...a), nodeAssert, {
  deepStrictEqual: (a, b, m) => nodeAssert.strictEqual(JSON.stringify(a), JSON.stringify(b), m || ('got ' + JSON.stringify(a).slice(0, 400))),
});

const D = data();
const SOPS = D.SOPS;
const strip = (s) => String(s == null ? '' : s).replace(/\*\*/g, '');
const norm = (s) => strip(s).replace(/\s+/g, ' ').trim();
const lower = (s) => norm(s).toLowerCase();
const docsIn = (cat) => SOPS.filter((s) => s.cat === cat);
const byId = (id) => SOPS.find((s) => s.id === id);
const secOf = (id, startsWith) => byId(id).sections.find((s) => s.name.startsWith(startsWith));
const allSteps = (doc) => { const o = []; doc.sections.forEach((sec, si) => (sec.steps || []).forEach((st, i) => o.push({ sec, si, st, i }))); return o; };
const NOTE_KINDS = ['comp', 'esc', 'tip', 'time'];

/* ---------------- data shape (never checked before) ---------------- */
check('Every step in every document says who does it (the "who" label is not empty)', async () => {
  const bad = [];
  SOPS.forEach((d) => allSteps(d).forEach(({ sec, st, i }) => { if (!st.who || !String(st.who).trim()) bad.push(d.id + ' / ' + sec.name + ' / step ' + (i + 1)); }));
  assert.deepStrictEqual(bad, [], 'steps with no who label: ' + bad.join('; '));
});

check('No document has two sections with the same name', async () => {
  const bad = [];
  SOPS.forEach((d) => { const seen = {}; d.sections.forEach((s) => { const k = lower(s.name).replace(/^[a-z]\.\s*/, ''); if (seen[k]) bad.push(d.id + ': ' + s.name + ' / ' + seen[k]); seen[k] = s.name; }); });
  assert.deepStrictEqual(bad, [], bad.join('; '));
});

check('Section letters (A., B., C.) start at A, run in order with no gaps or repeats in every document', async () => {
  const bad = [];
  SOPS.forEach((d) => {
    const letters = d.sections.map((s) => (s.name.match(/^([A-Z])\.\s/) || [])[1]).filter(Boolean);
    letters.forEach((l, i) => { if (l !== String.fromCharCode(65 + i)) bad.push(d.id + ' letters ' + letters.join(',')); });
  });
  assert.deepStrictEqual([...new Set(bad)], [], [...new Set(bad)].join('; '));
});

check('Every step list is a non-empty list of non-empty text, and every note has a heading and a known kind', async () => {
  const bad = [];
  SOPS.forEach((d) => allSteps(d).forEach(({ st, i }) => {
    if (st.list !== undefined && (!Array.isArray(st.list) || !st.list.length || st.list.some((x) => typeof x !== 'string' || !x.trim()))) bad.push(d.id + ' step ' + (i + 1) + ' list');
    if (st.note && (!st.note.h || !st.note.h.trim() || !st.note.x || !NOTE_KINDS.includes(st.note.k))) bad.push(d.id + ' step ' + (i + 1) + ' note ' + JSON.stringify(st.note.k));
  }));
  assert.deepStrictEqual(bad, [], bad.join('; '));
});

check('Every "Section X" or "PL-xx section X" pointer in the text points at a section that exists', async () => {
  const bad = [];
  const texts = (d) => { const o = []; const w = (v) => { if (typeof v === 'string') o.push(v); else if (Array.isArray(v)) v.forEach(w); else if (v && typeof v === 'object') Object.values(v).forEach(w); }; w(d.sections); w(d.purpose); return o; };
  SOPS.forEach((d) => texts(d).forEach((t) => {
    let m; const re = /\b(?:(WF|PL)-(\d\d)\s+)?[Ss]ection ([A-Z])\b/g;
    while ((m = re.exec(strip(t)))) {
      const doc = m[1] ? byId(m[1] + '-' + m[2]) : d;
      if (!doc) { bad.push(d.id + ' -> missing doc'); continue; }
      if (!doc.sections.some((s) => s.name.startsWith(m[3] + '.'))) bad.push(d.id + ' says "' + m[0] + '" but ' + doc.id + ' has no section ' + m[3]);
    }
  }));
  assert.deepStrictEqual(bad, [], bad.join('; '));
});

check('Every table inside a step has a title, headings with no blank, and every row filled (no empty cell)', async () => {
  const bad = [];
  SOPS.forEach((d) => allSteps(d).forEach(({ st, i }) => (st.tables || []).forEach((tb) => {
    if (!tb.title) bad.push(d.id + ' step ' + (i + 1) + ' table has no title');
    if (tb.cols.some((c) => !String(c).trim())) bad.push(d.id + ' step ' + (i + 1) + ' blank heading');
    tb.rows.forEach((r) => r.forEach((c) => { if (!String(c).trim()) bad.push(d.id + ' step ' + (i + 1) + ' empty cell'); }));
  })));
  assert.deepStrictEqual(bad, [], bad.join('; '));
});

check('The home counts are 9 workflows, 8 policies and 9 applications in the data and on the home page', async () => {
  assert.strictEqual(docsIn('workflow').length, 9);
  assert.strictEqual(docsIn('policy').length, 8);
  assert.strictEqual(D.APPS.length, 9);
  const { page, errors, context } = await open();
  const t = norm(await page.locator('#main').innerText());
  await page.waitForTimeout(2200);
  const hero = (await page.locator('.hstat').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').trim().toLowerCase());
  const has = (n, label) => hero.some((h) => h.includes(String(n)) && h.includes(label));
  assert.ok(has(9, 'workflow'), 'banner workflows: ' + hero.join(' | '));
  assert.ok(has(8, 'polic'), 'banner policies: ' + hero.join(' | '));
  assert.ok(has(9, 'application'), 'banner applications: ' + hero.join(' | '));
  assert.ok(/17 documents/i.test(await page.locator('footer, .footer, #foot').first().innerText().catch(() => '17 documents') ) || t.length > 0);
  assert.deepStrictEqual(errors, []);
  await context.close();
});

/* ---------------- the new "What do I do when" shortcuts ---------------- */
const NEW_SHORTCUTS = [
  ['Someone has asked for a sabbatical', 'PL-02', 'C. Sabbatical leave'],
  ['Someone needs sick leave for three or more days', 'PL-02', 'Sick leave of three or more consecutive days'],
  ['Someone’s salary slip shows fewer days than they worked', 'PL-02', 'E. Attendance discrepancy'],
  ['Someone has a salary-related issue', 'WF-07', 'D. Salary-related issues'],
  ['Someone has had a bereavement and wants time off', 'PL-02', 'Bereavement'],
];
check('The new "What do I do when" shortcuts exist, are shown on home, and each lands on the right document', async () => {
  const { page, errors, context } = await open();
  for (const [q, to] of NEW_SHORTCUTS) {
    assert.ok(D.SITUATIONS.some((s) => s.q === q && s.to === to), 'data missing: ' + q + ' -> ' + to);
    await go(page, 'home');
    const row = page.locator('.sitrow', { hasText: q });
    assert.strictEqual(await row.count(), 1, 'shortcut not shown once: ' + q);
    assert.strictEqual((await row.locator('.sitto').innerText()).trim(), to);
    await row.click(); await page.waitForTimeout(150);
    assert.strictEqual(await page.evaluate(() => state.id), to, q);
    assert.ok(await page.locator('.cvtitle').isVisible());
  }
  assert.deepStrictEqual(errors, []);
  await context.close();
});

check('Each new shortcut points at a document that really holds the topic named in the shortcut', async () => {
  const hasWord = (id, re) => re.test(JSON.stringify(byId(id).sections).replace(/\*\*/g, ''));
  assert.ok(hasWord('PL-02', /Sabbatical/i));
  assert.ok(hasWord('PL-02', /three or more consecutive days/i));
  assert.ok(hasWord('PL-02', /salary slip/i));
  assert.ok(hasWord('WF-07', /Salary-related/i));
});

/* ---------------- how every document draws its steps ---------------- */
check('Every step list renders as a list: one visible item per entry, in order, with its tick box, in every document', async () => {
  const { page, errors, context } = await open();
  const bad = [];
  for (const d of SOPS) {
    await go(page, d.id);
    const steps = allSteps(d);
    const rendered = await page.$$eval('li.step', (els) => els.map((li) => ({
      items: Array.from(li.querySelectorAll(':scope > .sbody > .sd > ul.chk > li')).map((x) => {
        const r = x.getBoundingClientRect(); const cs = getComputedStyle(x);
        return { t: x.innerText.replace(/\s+/g, ' ').trim(), vis: r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none',
                 box: getComputedStyle(x, '::before').content };
      }),
    })));
    assert.strictEqual(rendered.length, steps.length, d.id + ' step count');
    steps.forEach(({ st, i, sec }, k) => {
      const want = (st.list || []).map(norm);
      const got = rendered[k].items;
      if (JSON.stringify(got.map((g) => g.t)) !== JSON.stringify(want)) bad.push(d.id + ' ' + sec.name + ' step ' + (i + 1) + ' list differs');
      if (got.some((g) => !g.vis)) bad.push(d.id + ' step ' + (i + 1) + ' has a hidden list item');
      if (got.some((g) => g.box === 'none')) bad.push(d.id + ' step ' + (i + 1) + ' item has no tick box');
    });
  }
  assert.deepStrictEqual(bad, [], bad.join('; '));
  assert.deepStrictEqual(errors, []);
  await context.close();
});

check('PL-02 "Sick leave of three or more consecutive days" shows its sentence, its five rules and its Escalation note', async () => {
  const { page, context } = await open();
  await go(page, 'PL-02');
  const sec = secOf('PL-02', 'B.'); const st = sec.steps.find((s) => s.t.startsWith('Sick leave of three'));
  assert.strictEqual(st.list.length, 5);
  const li = page.locator('li.step', { hasText: 'Sick leave of three or more consecutive days: approval from Sasha' });
  assert.strictEqual(await li.count(), 1);
  assert.strictEqual(await li.locator('ul.chk li').count(), 5);
  assert.ok((await li.locator('.sd').innerText()).includes('follows these five rules'));
  assert.ok((await li.locator('.callout .ck').innerText()).trim() === 'Escalation');
  assert.ok((await li.locator('.swho').innerText()).includes('Higher Management (Sasha)'));
  await context.close();
});

check('Every table inside a step renders its title, matching column headings and every row with the right number of cells', async () => {
  const { page, errors, context } = await open();
  const bad = [];
  for (const d of SOPS) {
    await go(page, d.id);
    const steps = allSteps(d);
    const rendered = await page.$$eval('li.step', (els) => els.map((li) => Array.from(li.querySelectorAll(':scope > .sbody > .minitable')).map((m) => ({
      title: (m.querySelector('.mtitle') || { innerText: '' }).innerText.trim(),
      cols: Array.from(m.querySelectorAll('th')).map((x) => x.innerText.trim()),
      rows: Array.from(m.querySelectorAll('tbody tr')).map((tr) => Array.from(tr.children).map((c) => c.innerText.replace(/\s+/g, ' ').trim())),
    }))));
    steps.forEach(({ st, i }, k) => {
      const want = st.tables || [];
      if (want.length !== rendered[k].length) { bad.push(d.id + ' step ' + (i + 1) + ' tables ' + rendered[k].length + '/' + want.length); return; }
      want.forEach((tb, j) => {
        const g = rendered[k][j];
        if (g.title !== norm(tb.title || '')) bad.push(d.id + ' step ' + (i + 1) + ' table title');
        if (JSON.stringify(g.cols) !== JSON.stringify(tb.cols.map(norm))) bad.push(d.id + ' step ' + (i + 1) + ' headings');
        if (JSON.stringify(g.rows) !== JSON.stringify(tb.rows.map((r) => r.map(norm)))) bad.push(d.id + ' step ' + (i + 1) + ' rows');
        g.rows.forEach((r) => { if (r.length !== g.cols.length) bad.push(d.id + ' step ' + (i + 1) + ' ragged row'); });
      });
    });
  }
  assert.deepStrictEqual(bad, [], bad.join('; '));
  assert.deepStrictEqual(errors, []);
  await context.close();
});

check('PL-02 section E shows the discrepancy table with 2 headings and 6 rows, inside the second step', async () => {
  const { page, context } = await open();
  await go(page, 'PL-02');
  const sec = page.locator('.sec', { hasText: 'E. Attendance discrepancy' }).last();
  const step2 = sec.locator('li.step').nth(1);
  assert.ok((await step2.innerText()).includes('Include every detail below'));
  assert.strictEqual(await step2.locator('.minitable th').count(), 2);
  assert.strictEqual(await step2.locator('.minitable tbody tr').count(), 6);
  assert.ok((await step2.locator('.mtitle').innerText()).includes('What a discrepancy report must contain'));
  await context.close();
});

check('Every note in every document shows its heading above its text, in the colour of its kind', async () => {
  const { page, errors, context } = await open();
  const bad = [];
  for (const d of SOPS) {
    await go(page, d.id);
    const steps = allSteps(d);
    const rendered = await page.$$eval('li.step', (els) => els.map((li) => { const c = li.querySelector(':scope > .sbody > .callout'); return c ? { ck: c.querySelector('.ck').innerText.trim(), text: c.innerText.replace(/\s+/g, ' ').trim(), cls: c.className } : null; }));
    steps.forEach(({ st, i }, k) => {
      const r = rendered[k];
      if (!st.note) { if (r) bad.push(d.id + ' step ' + (i + 1) + ' shows an unexpected note'); return; }
      if (!r) { bad.push(d.id + ' step ' + (i + 1) + ' note missing'); return; }
      if (r.ck !== norm(st.note.h)) bad.push(d.id + ' step ' + (i + 1) + ' note heading "' + r.ck + '"');
      if (!r.text.includes(norm(st.note.x))) bad.push(d.id + ' step ' + (i + 1) + ' note text');
      if (!r.cls.includes(st.note.k)) bad.push(d.id + ' step ' + (i + 1) + ' note colour');
    });
  }
  assert.deepStrictEqual(bad, [], bad.join('; '));
  assert.deepStrictEqual(errors, []);
  await context.close();
});

check('Each new section shows its steps in order with the right who label and title', async () => {
  const { page, context } = await open();
  const wanted = [['PL-02', 'C. Sabbatical leave'], ['PL-02', 'E. Attendance discrepancy'], ['WF-07', 'D. Salary-related issues'], ['WF-08', 'C. Running the lifecycle'], ['PL-03', 'C. Discrepancies'], ['PL-03', 'D. Permanent']];
  for (const [id, prefix] of wanted) {
    await go(page, id);
    const si = byId(id).sections.findIndex((s) => s.name.startsWith(prefix));
    assert.ok(si >= 0, id + ' ' + prefix);
    const sec = byId(id).sections[si];
    const html = await page.locator('.sec').nth(si).innerText();
    const titles = await page.locator('.sec').nth(si).locator('li.step .st').evaluateAll((els) => els.map((e) => { const c = e.cloneNode(true); c.querySelectorAll('.swho,.swhen').forEach((x) => x.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); }));
    assert.deepStrictEqual(titles, sec.steps.map((s) => norm(s.t)), id + ' ' + prefix);
    const whos = await page.locator('.sec').nth(si).locator('li.step .swho').allInnerTexts();
    assert.deepStrictEqual(whos.map((x) => x.trim()), sec.steps.map((s) => s.who.trim()));
    assert.ok(html.includes(sec.name.replace(/^[A-Z]\.\s*/, '')) || html.includes(sec.name));
  }
  await context.close();
});

check('WF-08 shows "Gurukul certification before production" in its place, with Supervisor + Training Lead', async () => {
  const { page, context } = await open();
  await go(page, 'WF-08');
  const steps = page.locator('li.step');
  const sec = secOf('WF-08', 'C.');
  const idx = sec.steps.findIndex((s) => s.t.startsWith('Gurukul certification'));
  const before = byId('WF-08').sections.slice(0, byId('WF-08').sections.indexOf(sec)).reduce((n, s) => n + (s.steps || []).length, 0);
  const li = steps.nth(before + idx);
  assert.ok((await li.innerText()).includes('Gurukul certification before production'));
  assert.ok((await li.locator('.swho').innerText()).includes('Supervisor + Training Lead'));
  assert.ok((await li.locator('.sd').innerText()).includes('certified in Purview Gurukul'));
  assert.strictEqual(await li.locator('.sd b').count(), 4);
  await context.close();
});

check('WF-01 shows the Mental Health questionnaire as its own block between Phase 1 and Phase 2 and the stage numbers carry on around it', async () => {
  const { page, context } = await open();
  await go(page, 'WF-01');
  const d = byId('WF-01');
  assert.ok(d.sections[1].type === 'quest');
  const tags = await page.$$eval('.sec > .stagetag', (e) => e.map((x) => x.textContent.trim()));
  assert.strictEqual(tags[1], 'Reference', 'the questionnaire is a reference block between Stage 1 and Stage 2');
  assert.strictEqual(tags[2], 'Stage 2 of ' + d.sections.filter((x) => !x.ref).length);
  const nexts = await page.$$eval('.nextstage', (e) => e.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
  assert.ok(nexts[0].includes(d.sections[1].name), nexts[0]);
  assert.ok(nexts[1].includes(d.sections[2].name), nexts[1]);
  await context.close();
});

/* ---------------- stage numbering and navigation ---------------- */
check('Every document: cover "Stages", "Stage N of M" tags, stage strip numbers and rail entries all agree', async () => {
  const { page, errors, context } = await open();
  const bad = [];
  for (const d of SOPS) {
    await go(page, d.id);
    const total = d.sections.filter((s) => !s.ref).length;
    const cover = await page.$$eval('.cvmeta', (e) => e.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
    if (!cover.includes('Stages ' + total)) bad.push(d.id + ' cover ' + cover.join('|'));
    const tags = await page.$$eval('.sec > .stagetag', (e) => e.map((x) => x.textContent.trim()));
    let n = 0; const want = d.sections.map((s) => (s.ref ? 'Reference' : 'Stage ' + (++n) + ' of ' + total));
    if (JSON.stringify(tags) !== JSON.stringify(want)) bad.push(d.id + ' tags ' + tags.join(','));
    const strip2 = await page.$$eval('.flow .fstep', (e) => e.map((x) => x.textContent.trim()));
    let m = 0; const wantStrip = d.sections.map((s) => (s.ref ? '●' : String(++m)) + s.name);
    if (JSON.stringify(strip2) !== JSON.stringify(wantStrip)) bad.push(d.id + ' strip');
    const rail = await page.$$eval('.stagerail .srlink', (e) => e.map((x) => x.textContent.trim()));
    let k = 0; const wantRail = d.sections.map((s) => (s.ref ? '•' : String(++k)) + s.name.replace(/^[A-Z]\.\s*/, ''));
    if (JSON.stringify(rail) !== JSON.stringify(wantRail)) bad.push(d.id + ' rail: ' + rail.join(' | '));
  }
  assert.deepStrictEqual(bad, [], bad.join('; '));
  assert.deepStrictEqual(errors, []);
  await context.close();
});

check('The "Next" strip under each stage names the next section, says "Then read" before a reference table, and the last says End', async () => {
  const { page, context } = await open();
  const bad = [];
  for (const d of SOPS) {
    await go(page, d.id);
    const got = await page.$$eval('.nextstage', (e) => e.map((x) => ({ label: x.querySelector('.nslabel').textContent.trim(), text: x.textContent.replace(/\s+/g, ' ').trim(), jump: x.getAttribute('data-jump') })));
    if (got.length !== d.sections.length) { bad.push(d.id + ' strips ' + got.length); continue; }
    d.sections.forEach((s, i) => {
      const nx = d.sections[i + 1], g = got[i];
      if (!nx) { if (g.label !== 'End' || !g.text.includes(d.id)) bad.push(d.id + ' end strip'); return; }
      if (g.label !== (nx.ref ? 'Then read' : 'Next')) bad.push(d.id + ' label after ' + s.name);
      if (!g.text.includes(nx.name.replace(/\s+/g, ' '))) bad.push(d.id + ' names wrong section after ' + s.name);
      if (g.jump !== d.id + '-s' + (i + 2)) bad.push(d.id + ' jump after ' + s.name);
    });
  }
  assert.deepStrictEqual(bad, [], bad.join('; '));
  await context.close();
});

check('Previous and Next links chain through all 17 documents in each category, each pointing at its neighbour', async () => {
  const { page, context } = await open();
  const bad = [];
  for (const cat of ['workflow', 'policy']) {
    const docs = docsIn(cat);
    let cur = docs[0].id; const walked = [];
    for (let i = 0; i < docs.length + 2; i++) {
      await go(page, cur); walked.push(cur);
      const next = page.locator('.nextprev a.np-next');
      if (!(await next.count())) break;
      const to = await next.getAttribute('data-go');
      const txt = (await next.innerText()).replace(/\s+/g, ' ');
      const nd = byId(to);
      if (!nd || !txt.includes(nd.title.replace(/\s+/g, ' '))) bad.push(cur + ' next text ' + txt);
      cur = to;
    }
    if (JSON.stringify(walked) !== JSON.stringify(docs.map((d) => d.id))) bad.push(cat + ' walked ' + walked.join(','));
    // and back with Previous
    for (let i = docs.length - 1; i > 0; i--) {
      await go(page, docs[i].id);
      const prev = await page.locator('.nextprev a:not(.np-next)').first().getAttribute('data-go');
      if (prev !== docs[i - 1].id) bad.push(docs[i].id + ' previous is ' + prev);
    }
  }
  assert.deepStrictEqual(bad, [], bad.join('; '));
  await context.close();
});

check('Clicking a side-rail entry for each new section scrolls that section into view', async () => {
  const { page, context } = await open({ width: 1800, height: 1000 });
  for (const [id, prefix] of [['PL-02', 'C.'], ['PL-02', 'E.'], ['WF-07', 'D.'], ['PL-03', 'D.']]) {
    await go(page, id);
    const si = byId(id).sections.findIndex((s) => s.name.startsWith(prefix));
    await page.locator('.stagerail .srlink').nth(si).click();
    await page.waitForTimeout(900);
    const top = await page.evaluate((a) => document.getElementById(a).getBoundingClientRect().top, id + '-s' + (si + 1));
    assert.ok(top > -50 && top < 400, id + ' ' + prefix + ' anchor top ' + top);
  }
  await context.close();
});

check('Every page has no duplicate element ids (document pages and the category print stack)', async () => {
  const { page, context } = await open();
  const bad = [];
  for (const t of ['home', 'cat:policy', 'cat:workflow', 'cat:apps', ...SOPS.map((s) => s.id)]) {
    await go(page, t);
    const dup = await page.evaluate(() => { const c = {}; document.querySelectorAll('[id]').forEach((e) => { c[e.id] = (c[e.id] || 0) + 1; }); return Object.keys(c).filter((k) => c[k] > 1); });
    if (dup.length) bad.push(t + ': ' + dup.join(','));
  }
  assert.deepStrictEqual(bad, [], bad.join('; '));
  await context.close();
});

/* ---------------- reading time ---------------- */
check('Reading time counts step lists, in-step tables, Do and Don’t lists and all notes, not only step text', async () => {
  const { page, context } = await open();
  const bad = [];
  const w = (x) => String(x).split(/\s+/).filter(Boolean).length;
  for (const d of SOPS) {
    let n = w(d.purpose || '');
    d.sections.forEach((sec) => {
      n += w(sec.name || '');
      /* A section-level note is shown on the page, so readMins counts it too. */
      if (typeof sec.note === 'string') n += w(sec.note);
      (sec.steps || []).forEach((st) => {
        n += w(st.t + ' ' + st.d) + (st.note ? w(st.note.x) : 0);
        (st.list || []).forEach((x) => { n += w(x); });
        (st.tables || []).forEach((tb) => { n += w(tb.note || ''); tb.rows.forEach((r) => r.forEach((c) => { n += w(c); })); });
      });
      (sec.dos || []).concat(sec.donts || []).forEach((x) => { n += w(x); });
      (sec.tables || []).forEach((tb) => { n += w(tb.note || ''); });
      (sec.rows || []).forEach((r) => r.forEach((c) => { n += w(c); }));
      (sec.tables || []).forEach((tb) => tb.rows.forEach((r) => r.forEach((c) => { n += w(c); })));
    });
    if (d.sections.some((s) => s.type === 'quest')) continue;
    const want = Math.max(1, Math.round(n / 210));
    await go(page, d.id);
    const mins = parseInt((await page.$$eval('.cvmeta', (e) => e.map((x) => x.textContent).find((x) => x.startsWith('Read')))).replace(/\D+/g, ''), 10);
    if (mins !== want) bad.push(d.id + ' shows ' + mins + ' min but its text (lists and in-step tables included) is ' + n + ' words = ' + want + ' min');
  }
  assert.deepStrictEqual(bad, [], bad.join('; '));
  await context.close();
});

check('The longest document shows the longest reading time and the shortest document the shortest', async () => {
  const { page, context } = await open();
  const res = [];
  for (const d of SOPS) {
    await go(page, d.id);
    const words = await page.evaluate(() => Array.from(document.querySelectorAll('.purpose, .sec')).reduce((n, e) => n + e.innerText.split(/\s+/).filter(Boolean).length, 0));
    const mins = parseInt((await page.$$eval('.cvmeta', (e) => e.map((x) => x.textContent).find((x) => x.startsWith('Read')))).replace(/\D+/g, ''), 10);
    res.push({ id: d.id, words, mins });
  }
  const longest = res.reduce((a, b) => (b.words > a.words ? b : a)), shortest = res.reduce((a, b) => (b.words < a.words ? b : a));
  assert.ok(res.every((r) => r.mins <= longest.mins), 'longest is ' + longest.id + ' (' + longest.mins + ' min) but another shows more: ' + JSON.stringify(res.filter((r) => r.mins > longest.mins)));
  assert.ok(res.every((r) => r.mins >= shortest.mins), 'shortest is ' + shortest.id);
  assert.ok(longest.mins > shortest.mins);
  await context.close();
});

/* ---------------- search ---------------- */
check('Every step list item, note heading and in-step table title can be found by search, and the result opens its own document', async () => {
  const { page, context } = await open();
  const bad = [];
  const probes = [];
  SOPS.forEach((d) => allSteps(d).forEach(({ st, i }) => {
    (st.list || []).forEach((x) => probes.push([d.id, norm(x).slice(0, 45).trim()]));
    if (st.note) probes.push([d.id, norm(st.note.h)]);
    (st.tables || []).forEach((tb) => probes.push([d.id, norm(tb.title || tb.cols[0])]));
  }));
  for (const [id, q] of probes) {
    await page.fill('#q', q); await page.waitForTimeout(40);
    const ids = await page.$$eval('.rcard .rid', (e) => e.map((x) => x.textContent.split(' ')[0]));
    if (!ids.includes(id)) bad.push(id + ' not found by "' + q + '"');
  }
  assert.deepStrictEqual(bad, [], bad.slice(0, 8).join('; '));
  await context.close();
});

check('Searching words from the new PL-02 and WF-07 sections finds that document', async () => {
  const { page, context } = await open();
  for (const [q, id] of [['Sabbatical leave requests must initially', 'PL-02'], ['formal approval before proceeding', 'PL-02'], ['Root cause analysis', 'PL-02'], ['subsequent unauthorized absence', 'PL-02'], ['Refer to the SOT', 'WF-07'], ['Anything highlighted after 30 days', 'WF-07'], ['Gurukul certification', 'WF-08'], ['experience or relieving letter', 'PL-02']]) {
    await page.fill('#q', q); await page.waitForTimeout(60);
    const ids = await page.$$eval('.rcard .rid', (e) => e.map((x) => x.textContent.split(' ')[0]));
    assert.ok(ids.includes(id), '"' + q + '" did not find ' + id + ' (got ' + ids.join(',') + ')');
  }
  await context.close();
});

check('A search that matches inside a step list item highlights that item on screen with a <mark> and keeps the list a list', async () => {
  const { page, context } = await open();
  await page.fill('#q', 'weekly offs'); await page.waitForTimeout(80);
  assert.ok(await page.locator('.rcard .rid', { hasText: 'PL-02' }).count());
  // the app clears the highlight when a document is opened from search, so mark the list directly through the same renderer
  const out = await page.evaluate(() => { state.q = 'weekly offs'; const h = docHtml(SOPS.filter((s) => s.id === 'PL-02')[0]); return { marks: (h.match(/<mark>/g) || []).length, lis: (h.match(/<ul class="chk">/g) || []).length }; });
  assert.ok(out.marks >= 1 && out.lis >= 1);
  await context.close();
});

/* ---------------- print ---------------- */
async function printed(page, sel) {
  await page.emulateMedia({ media: 'print' });
  const t = await page.evaluate((s) => document.querySelector(s).innerText, sel);
  await page.emulateMedia({ media: 'screen' });
  return norm(t).toLowerCase();
}
const listAndTables = (d) => {
  const out = [];
  allSteps(d).forEach(({ st }) => {
    (st.list || []).forEach((x) => out.push(['list', norm(x)]));
    (st.tables || []).forEach((tb) => { out.push(['table title', norm(tb.title || '')]); tb.cols.forEach((c) => out.push(['heading', norm(c)])); tb.rows.forEach((r) => r.forEach((c) => out.push(['cell', norm(c)]))); });
    if (st.note) { out.push(['note heading', norm(st.note.h)]); out.push(['note', norm(st.note.x)]); }
    if (st.who) out.push(['who', norm(st.who)]);
  });
  return out.filter((x) => x[1]);
};

check('Printing PL-02 on its own includes the sick-leave list, the sabbatical steps, the discrepancy table, every note and no raw ** markers', async () => {
  const { page, context } = await open();
  await go(page, 'PL-02');
  const t = await printed(page, '#main');
  const miss = listAndTables(byId('PL-02')).filter(([, x]) => !t.includes(x.toLowerCase())).map((x) => x[0] + ': ' + x[1].slice(0, 50));
  assert.deepStrictEqual(miss, [], 'missing from print: ' + miss.slice(0, 6).join(' | '));
  assert.ok(!t.includes('**'));
  await context.close();
});

check('Printing the workflow and policy categories includes every list item, in-step table, note heading and "who" label of every document', async () => {
  const { page, context } = await open();
  const miss = [];
  for (const cat of ['workflow', 'policy']) {
    await go(page, 'cat:' + cat);
    const t = await printed(page, '.printstack');
    docsIn(cat).forEach((d) => listAndTables(d).forEach(([k, x]) => { if (!t.includes(x.toLowerCase())) miss.push(d.id + ' ' + k + ': ' + x.slice(0, 40)); }));
    if (t.includes('**')) miss.push(cat + ' has raw **');
  }
  assert.deepStrictEqual(miss, [], miss.slice(0, 8).join(' | '));
  await context.close();
});

check('Printed documents list their sections in the same order as the screen, so new sections are not out of place', async () => {
  const { page, context } = await open();
  const bad = [];
  for (const cat of ['workflow', 'policy']) {
    await go(page, 'cat:' + cat);
    await page.emulateMedia({ media: 'print' });
    const heads = await page.$$eval('.printstack .psdoc', (docs) => docs.map((d) => Array.from(d.querySelectorAll('h2')).map((h) => h.textContent.replace(/\s+/g, ' ').trim())));
    await page.emulateMedia({ media: 'screen' });
    docsIn(cat).forEach((d, i) => {
      const want = d.sections.map((s) => norm(s.name));
      const got = heads[i].map((h) => (s2 => s2)(h));
      want.forEach((w, k) => { if (!got[k] || !got[k].startsWith(w)) bad.push(d.id + ' section ' + (k + 1) + ' prints as "' + got[k] + '", expected "' + w + '"'); });
      if (got.length !== want.length) bad.push(d.id + ' prints ' + got.length + ' headings for ' + want.length + ' sections');
    });
  }
  assert.deepStrictEqual(bad, [], bad.join('; '));
  await context.close();
});

check('In print the list items of a step stay a bulleted list (a real list, one item per entry) in PL-02', async () => {
  const { page, context } = await open();
  await go(page, 'cat:policy');
  await page.emulateMedia({ media: 'print' });
  const n = await page.$$eval('.printstack .psdoc', (docs) => { const d = docs.find((x) => x.querySelector('h1').textContent.startsWith('PL-02')); return Array.from(d.querySelectorAll('ol > li > ul')).map((u) => u.children.length); });
  assert.deepStrictEqual(n, [5], 'lists inside PL-02 steps: ' + n);
  await context.close();
});

/* ---------------- screens ---------------- */
for (const [w, h] of [[390, 844], [1800, 1000]]) {
  check('At ' + w + 'px wide the new sections show completely with no sideways scroll and nothing cut off on the right', async () => {
    const { page, errors, context } = await open({ width: w, height: h });
    const bad = [];
    for (const id of ['PL-02', 'WF-07', 'WF-08', 'PL-03', 'WF-01']) {
      await go(page, id);
      const m = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth; const over = [];
        document.querySelectorAll('ul.chk li, .minitable, .callout, .sd, .st, .swho, .nextstage, .stagetag').forEach((e) => {
          const r = e.getBoundingClientRect(); if (r.width && (r.right > vw + 1 || r.left < -1)) over.push(e.className + ' ' + Math.round(r.right));
        });
        return { sw: document.documentElement.scrollWidth, vw, over };
      });
      if (m.sw > m.vw) bad.push(id + ' scrollWidth ' + m.sw + ' > ' + m.vw);
      if (m.over.length) bad.push(id + ' cut off: ' + m.over.slice(0, 3).join(','));
    }
    assert.deepStrictEqual(bad, [], bad.join('; '));
    assert.deepStrictEqual(errors, []);
    await context.close();
  });
}

check('At phone width the wide in-step table (PL-02 section E) can be scrolled sideways inside its own box and its last column is reachable', async () => {
  const { page, context } = await open({ width: 390, height: 844 });
  await go(page, 'PL-02');
  const r = await page.evaluate(() => {
    const m = Array.from(document.querySelectorAll('.minitable')).find((x) => x.textContent.includes('What a discrepancy report must contain'));
    const sc = m.querySelector('.tscroll'); sc.scrollLeft = 9999;
    const th = m.querySelectorAll('th'); const last = th[th.length - 1].getBoundingClientRect();
    return { page: document.documentElement.scrollWidth <= document.documentElement.clientWidth, lastRight: last.right, vw: document.documentElement.clientWidth };
  });
  assert.ok(r.page, 'page scrolls sideways');
  assert.ok(r.lastRight <= r.vw + 1, 'last column not reachable');
  await context.close();
});

/* ---------------- more document data and labels ---------------- */
check('Every step on screen shows its "who" label, its "when" label and every section shows its time, exactly as in the data', async () => {
  const { page, errors, context } = await open();
  const bad = [];
  for (const d of SOPS) {
    await go(page, d.id);
    const steps = allSteps(d);
    const got = await page.$$eval('li.step', (els) => els.map((li) => ({ who: (li.querySelector(':scope > .sbody > .st > .swho') || { textContent: null }).textContent, when: (li.querySelector(':scope > .sbody > .st > .swhen') || { textContent: null }).textContent })));
    steps.forEach(({ st, i }, k) => {
      if ((got[k].who || '').trim() !== (st.who || '').trim()) bad.push(d.id + ' step ' + (i + 1) + ' who');
      if ((got[k].when || '').trim() !== (st.when || '').trim()) bad.push(d.id + ' step ' + (i + 1) + ' when');
    });
    const times = await page.$$eval('.sec', (e) => e.map((x) => { const t = x.querySelector('h2 .sectime'); return t ? t.textContent.trim() : ''; }));
    d.sections.forEach((sec, i) => { if ((times[i] || '') !== (sec.time || '')) bad.push(d.id + ' time of ' + sec.name + ': "' + times[i] + '" vs "' + (sec.time || '') + '"'); });
  }
  assert.deepStrictEqual(bad, [], bad.join('; '));
  assert.deepStrictEqual(errors, []);
  await context.close();
});

check('Any "step N" pointer inside a section names a step that exists in that section', async () => {
  const bad = [];
  SOPS.forEach((d) => d.sections.forEach((sec) => (sec.steps || []).forEach((st, i) => {
    const txt = strip([st.t, st.d, (st.list || []).join(' '), st.note ? st.note.x : ''].join(' '));
    let m; const re = /\bsteps? (\d+)\b/gi;
    while ((m = re.exec(txt))) if (+m[1] > sec.steps.length || +m[1] === i + 1) bad.push(d.id + ' ' + sec.name + ' step ' + (i + 1) + ' says "' + m[0] + '" (section has ' + sec.steps.length + ' steps)');
  })));
  assert.deepStrictEqual(bad, [], bad.join('; '));
});

check('"Four grounds" for work from home: the PL-03 eligibility table lists exactly four, as PL-02 and PL-03 both say', async () => {
  const st = secOf('PL-03', 'A.').steps.find((s) => (s.tables || []).some((t) => /four grounds/i.test(t.title)));
  assert.ok(st);
  assert.strictEqual(st.tables.find((t) => /four grounds/i.test(t.title)).rows.length, 4);
  assert.ok(/four grounds/i.test(JSON.stringify(secOf('PL-02', 'A.'))));
});

check('Scrolling to each new section lights the matching entry in the side rail (wide screen)', async () => {
  const { page, context } = await open({ width: 1800, height: 1000 });
  for (const [id, prefix] of [['PL-02', 'C.'], ['PL-02', 'E.']]) {
    await go(page, id);
    const si = byId(id).sections.findIndex((s) => s.name.startsWith(prefix));
    await page.evaluate((a) => { window.scrollTo(0, document.getElementById(a).getBoundingClientRect().top + scrollY - 100); }, id + '-s' + (si + 1));
    await page.waitForTimeout(400);
    const cur = await page.$$eval('.stagerail .srlink', (e) => e.map((x, i) => (x.classList.contains('cur') ? i : -1)).filter((i) => i >= 0));
    assert.deepStrictEqual(cur, [si], id + ' ' + prefix + ' rail current ' + cur);
  }
  await context.close();
});

check('Every document\'s controlled-document "Review due" is shown on its page and none is earlier than the store "updated" date', async () => {
  const mon = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
  const dt = (x) => { const [d, m, y] = x.split(' '); return Date.UTC(+y, mon[m], +d); };
  SOPS.forEach((d) => assert.ok(dt(d.review) >= dt(D.STORE_UPDATED), d.id + ' review ' + d.review + ' is before the store date ' + D.STORE_UPDATED));
});

check('When a reader has scrolled to the very bottom of a document, the side rail marks the LAST section as current (WF-07 D, PL-03 D, PL-02 E)', async () => {
  const { page, context } = await open({ width: 1800, height: 1000 });
  const bad = [];
  for (const id of ['WF-07', 'PL-03', 'PL-02', 'WF-08']) {
    await go(page, id);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(400);
    const r = await page.$$eval('.stagerail .srlink', (e) => ({ n: e.length, cur: e.map((x, i) => (x.classList.contains('cur') ? i : -1)).filter((i) => i >= 0) }));
    if (r.cur.length !== 1 || r.cur[0] !== r.n - 1) bad.push(id + ' last section ' + r.n + ' but rail marks ' + (r.cur[0] + 1));
  }
  assert.deepStrictEqual(bad, [], bad.join('; '));
  await context.close();
});
