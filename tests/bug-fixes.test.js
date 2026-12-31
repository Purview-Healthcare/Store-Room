/* Checks for the bugs fixed in store v8.6 and v8.7. */
const { check, data, open, go, assert } = require('./lib');
const KEY = 'purview_store_room_apps';
const ids = (page) => page.$$eval('.rcard', (e) => e.map((x) => x.getAttribute('data-go')));
const box = (page) => page.inputValue('#q');
const onQ = (page) => page.evaluate(() => document.activeElement.id === 'q');

/* ---------- search ---------- */
check('Deleting search text back below two letters keeps the box, the cursor and the next letters typed', async () => {
  const { page } = await open();
  await go(page, 'PL-02');
  await page.click('#q');
  await page.keyboard.type('pi');
  await page.keyboard.press('Backspace');
  assert.strictEqual(await box(page), 'p');
  assert.ok(await onQ(page), 'the cursor left the search box');
  assert.ok((await page.innerText('#main h1')).includes(data().SOPS.find((s) => s.id === 'PL-02').title), 'the document did not come back');
  await page.keyboard.type('to');
  assert.strictEqual(await box(page), 'pto');
});
check('Searching any document number finds that document first', async () => {
  const { page } = await open();
  for (const s of data().SOPS) {
    await page.fill('#q', s.id.toLowerCase());
    assert.strictEqual((await ids(page))[0], s.id);
  }
});
check('Straight quotes and hyphens find, and highlight, the curly ones in the documents', async () => {
  const { page } = await open();
  for (const [typed, shown] of [["client's", 'client\u2019s'], ["don't", 'don\u2019t'], ['1-3', '1\u20133']]) {
    await page.fill('#q', typed);
    const marks = await page.$$eval('.rcard mark', (e) => e.map((x) => x.textContent.toLowerCase()));
    assert.ok(marks.includes(shown), typed + ' did not highlight ' + shown);
  }
});
check('Search also covers who a document applies to and who owns it', async () => {
  const { page } = await open();
  for (const s of data().SOPS) {
    await page.fill('#q', s.applies);
    assert.ok((await ids(page)).includes(s.id), s.id + ' not found by "applies to"');
  }
});
check('A search result that ends where the text ends has no trailing dots', async () => {
  const { page } = await open();
  const p = data().SOPS[0].purpose.replace(/\*\*/g, '');
  await page.fill('#q', p.slice(-30).replace(/\u2019/g, "'"));
  const t = await page.$eval('.rcard p', (e) => e.textContent);
  assert.ok(t.endsWith(p.slice(-30)), t);
});
check('Typing a search while a door is opening is not overridden by the door', async () => {
  const { page } = await open({ reducedMotion: 'no-preference' });
  await page.locator('.doorface').first().click();
  await page.fill('#q', 'leave');
  await page.waitForTimeout(1500);
  assert.ok(await page.locator('.results').count(), 'the door replaced the search');
  assert.strictEqual(await box(page), 'leave');
});
check('Clicking a second door opens the second door', async () => {
  const { page } = await open({ reducedMotion: 'no-preference' });
  await page.evaluate(() => { const d = document.querySelectorAll('.doorface'); d[0].click(); d[1].click(); });
  await page.waitForTimeout(1700);
  assert.ok(page.url().endsWith('#cat:workflow'), page.url());
});
check('On a phone the search box and the first result are both on screen while typing', async () => {
  const { page } = await open({ width: 390, height: 844 });
  await page.click('#browsetoggle');
  await page.click('#q');
  await page.keyboard.type('leave');
  await page.waitForTimeout(400);
  const r = await page.evaluate(() => ({ q: document.querySelector('#q').getBoundingClientRect().top, h: document.querySelector('.results h1').getBoundingClientRect().top, c: document.querySelector('.rcard').getBoundingClientRect().top, H: innerHeight }));
  assert.ok(r.q >= 0 && r.h > r.q && r.c < r.H, JSON.stringify(r));
  assert.ok(await onQ(page));
});

/* ---------- saved application edits ---------- */
check('Saved edits planted in browser storage never reach a normal reader', async () => {
  const { page } = await open({ admin: false, storage: { [KEY]: JSON.stringify({ drishti: { link: 'https://example.com/fake', desc: 'PLANTED' } }) } });
  await go(page, 'cat:apps');
  assert.ok(!(await page.innerHTML('#main')).match(/example\.com\/fake|PLANTED/));
  await page.fill('#q', 'PLANTED');
  assert.strictEqual(await page.locator('.rcard').count(), 0);
});
check('With browser storage full, a second edit does not undo the first', async () => {
  const { page } = await open();
  page.on('dialog', (d) => d.accept());
  await go(page, 'cat:apps');
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('full'); }; });
  for (const [key, text] of [['drishti', 'FIRST EDIT'], ['brahmastra', 'SECOND EDIT']]) {
    await page.click('.editbtn[data-key="' + key + '"]');
    await page.fill('#ed-desc', text);
    await page.click('.savebtn');
  }
  const t = await page.innerText('.appgrid');
  assert.ok(t.includes('FIRST EDIT') && t.includes('SECOND EDIT'), 'an unsaved edit was lost');
});
check('A published application change can be put back to the built-in value', async () => {
  const { page } = await open();
  const base = data().APPS.find((a) => a.key === 'drishti');
  await page.evaluate(() => { APP_BAKED.drishti = { status: 'planned', link: 'https://example.com/x', desc: 'Published desc' }; });
  await go(page, 'cat:apps');
  const fill = async () => {
    await page.click('.editbtn[data-key="drishti"]');
    await page.click('.stbtn[data-val="' + base.status + '"]');
    await page.fill('#ed-link', base.link || '');
    await page.fill('#ed-desc', base.desc);
  };
  await fill();
  await page.click('[data-act="copycfg"]');
  await page.waitForTimeout(200);
  assert.strictEqual(await page.evaluate(() => navigator.clipboard.readText()), 'var APP_BAKED = {};');
  await page.click('.savebtn');
  assert.ok(!(await page.innerText('.appgrid')).includes('Published desc'), 'the published value came back');
});
check('Copy config can be pasted into a script block whatever the description says', async () => {
  const { page } = await open();
  for (const bad of ['Use </script> carefully', '<!--<script> note']) {
    const out = await page.evaluate((d) => { APP_OVERRIDES = { drishti: { desc: d } }; return bakedConfigText(); }, bad);
    assert.ok(!out.includes('<'), out);
    assert.strictEqual(new Function(out + 'return APP_BAKED.drishti.desc;')(), bad);
  }
});
check('Editing an application keeps the page and the keyboard where they were', async () => {
  const { page } = await open({ height: 600 });
  await go(page, 'cat:apps');
  const key = data().APPS[data().APPS.length - 1].key;
  const step = async (sel) => {
    await page.locator(sel).scrollIntoViewIfNeeded();
    const before = await page.evaluate(() => scrollY);
    await page.$eval(sel, (e) => e.click());
    const r = await page.evaluate(() => ({ y: scrollY, f: document.activeElement.tagName }));
    assert.ok(before > 100, 'the card is not below the fold, so this proves nothing');
    assert.ok(Math.abs(r.y - before) < 200, sel + ' moved the page from ' + before + ' to ' + r.y);
    assert.strictEqual(r.f, 'BUTTON', sel + ' dropped the keyboard focus');
  };
  await step('.editbtn[data-key="' + key + '"]');
  await step('.stbtn[data-val="planned"]');
  await step('[data-act="cancel"]');
});
check('Notes and typing slips are refused as links; real addresses are accepted', async () => {
  const { page } = await open();
  const run = (v) => page.evaluate((x) => cleanLink(x), v);
  for (const v of ['TBD', 'N/A', 'my app page', 'https//example.com', 'user@example.com', '\\\\server\\share', 'https://exa mple.com']) assert.strictEqual(await run(v), null, v);
  for (const v of ['https://example.com', 'http://intranet/app', 'https://example.com/a b']) assert.strictEqual(await run(v), v);
  assert.strictEqual(await run('example.com/app'), 'https://example.com/app');
  assert.strictEqual(await run('localhost:8080'), 'https://localhost:8080');
});

/* ---------- documents ---------- */
check('PL-02: the sandwich rule points to the LWP step by name, and that step exists above it', async () => {
  const steps = data().SOPS.find((s) => s.id === 'PL-02').sections.flatMap((x) => x.steps || []);
  const at = steps.findIndex((s) => /sandwich/i.test(s.t)), lwp = steps.findIndex((s) => s.t === 'Apply the LWP rule');
  assert.ok(lwp > -1 && lwp < at);
  assert.ok(steps[at].note.x.includes('Apply the LWP rule') && !/step \d/.test(steps[at].note.x), steps[at].note.x);
});
check('Reading time counts the Do and Don\u2019t lists and the notes under tables', async () => {
  const { page } = await open();
  const r = await page.evaluate(() => {
    const words = 'word '.repeat(420).trim();
    const doc = (sec) => ({ purpose: 'x', sections: [Object.assign({ name: 'x' }, sec)] });
    return [doc({ dos: [words], donts: [] }), doc({ dos: [], donts: [words] }), doc({ steps: [{ t: 'x', d: 'x', tables: [{ rows: [], note: words }] }] })].map(readMins).join(',');
  });
  assert.strictEqual(r, '2,2,2');
});
check('The side list numbers match the stage numbers in the document', async () => {
  const { page } = await open({ width: 1800 });
  for (const s of data().SOPS) {
    await go(page, s.id);
    const rail = await page.$$eval('.srn', (e) => e.map((x) => x.textContent).join());
    const tags = await page.$$eval('.stagetag', (e) => e.map((x) => (/\d+/.exec(x.textContent) || ['\u2022'])[0]).join());
    assert.strictEqual(rail, tags, s.id);
  }
});

/* ---------- layout ---------- */
check('Home doors show all their content at every window width', async () => {
  const { page } = await open();
  for (const w of [320, 390, 768, 901, 960, 1024, 1139, 1199, 1200, 1280, 1366, 1440]) {
    await page.setViewportSize({ width: w, height: 800 });
    const cut = await page.$$eval('.doorface', (e) => e.filter((f) => f.scrollHeight > f.clientHeight + 1).length);
    assert.strictEqual(cut, 0, cut + ' doors cut off at ' + w + 'px');
  }
});
check('No category page slides sideways on a 320px phone', async () => {
  const { page } = await open({ width: 320, height: 640 });
  for (const c of ['cat:policy', 'cat:workflow', 'cat:apps']) {
    await go(page, c);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), c);
  }
});
check('On a phone no table has a first column wider than the screen', async () => {
  const { page } = await open({ width: 320, height: 640 });
  for (const s of data().SOPS) {
    await go(page, s.id);
    const wide = await page.$$eval('.tscroll', (e) => e.filter((b) => b.querySelector('th') && b.querySelector('th').offsetWidth > b.clientWidth).length);
    assert.strictEqual(wide, 0, s.id);
  }
});
check('The side list never covers the document text and always fits the window', async () => {
  const { page } = await open();
  await go(page, 'PL-02');
  for (const [w, h] of [[1445, 900], [1460, 900], [1477, 900], [1495, 900], [1510, 900], [1600, 600], [1920, 900]]) {
    await page.setViewportSize({ width: w, height: h });
    const r = await page.evaluate(() => {
      const a = document.querySelector('.stagerail').getBoundingClientRect(), d = document.querySelector('.doc').getBoundingClientRect();
      return { shown: a.width > 0, gap: a.left - d.right, bottom: a.bottom };
    });
    if (r.shown) assert.ok(r.gap >= 15 && r.bottom <= h, w + 'x' + h + ' ' + JSON.stringify(r));   /* 15px: a Windows scrollbar */
  }
});
check('With reduced motion on, nothing on a document or category page keeps moving', async () => {
  const { page } = await open();
  for (const t of ['PL-02', 'cat:apps', 'cat:policy']) {
    await go(page, t);
    assert.strictEqual(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getTiming().iterations === Infinity).length), 0, t);
  }
});
check('Every piece of text is dark enough to read (contrast 4.5 to 1, or 3 to 1 when large)', async () => {
  const { page } = await open({ width: 1800 });
  const scan = () => page.evaluate(() => {
    const nums = (c) => { const m = c.match(/[\d.]+/g).map(Number); return m.length < 4 ? m.concat(1) : m; };
    const over = (f, b) => [0, 1, 2].map((i) => f[i] * f[3] + b[i] * (1 - f[3]));
    const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const backs = (el) => {            /* every colour that may sit behind this element */
      const s = getComputedStyle(el), up = () => (el.parentElement ? backs(el.parentElement) : [[255, 255, 255]]);
      const g = s.backgroundImage.includes('gradient') && s.webkitBackgroundClip !== 'text' && !s.backgroundSize.includes('2px') ? s.backgroundImage.match(/rgba?\([^)]*\)/g).map(nums) : [nums(s.backgroundColor)];
      return g.every((c) => c[3] === 1) ? g : up().flatMap((b) => g.map((c) => over(c, b)));
    };
    const bad = {};
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const el = walk.currentNode.parentElement;
      if (!walk.currentNode.nodeValue.trim() || el.closest('script,style,svg,[aria-hidden="true"],.wordmark,.doorroom,.anchor') || !el.getClientRects().length) continue;
      const s = getComputedStyle(el);
      if (s.visibility === 'hidden') continue;
      const text = s.webkitBackgroundClip === 'text' ? s.backgroundImage.match(/rgba?\([^)]*\)/g).map(nums) : [nums(s.color)];
      const px = parseFloat(s.fontSize), big = px >= 24 || (px >= 18.66 && +s.fontWeight >= 700);
      const low = Math.min(...backs(s.webkitBackgroundClip === 'text' ? el.parentElement : el).flatMap((b) => text.map((t) => ratio(over(t, b), b))));
      if (low < (big ? 3 : 4.5)) bad[(el.className || el.tagName) + ' in ' + (el.parentElement.className || el.parentElement.tagName)] = low.toFixed(2);
    }
    return bad;
  });
  const all = {};
  for (const t of ['home', 'cat:policy', 'cat:apps', ...data().SOPS.map((s) => s.id)]) { await go(page, t); await page.waitForTimeout(250); Object.assign(all, await scan()); }
  await page.fill('#q', 'leave'); Object.assign(all, await scan());
  await go(page, 'cat:apps'); await page.click('.editbtn'); Object.assign(all, await scan());
  assert.strictEqual(JSON.stringify(all), '{}');
});

/* ---------- print ---------- */
check('Printed: no table is cut off, headings hold on to their section, and buttons stay off the paper', async () => {
  const { page } = await open({ width: 718 });   /* A4 with 0.4in margins */
  for (const s of data().SOPS) {
    await page.emulateMedia({ media: 'screen' });
    await go(page, s.id);
    await page.emulateMedia({ media: 'print' });
    const r = await page.evaluate(() => ({
      cut: [...document.querySelectorAll('.tscroll')].filter((b) => b.scrollWidth > b.clientWidth + 1).length,
      loose: [...document.querySelectorAll('.sec > h2')].filter((h) => getComputedStyle(h).breakAfter !== 'avoid').length,
      buttons: [...document.querySelectorAll('.copybtn, .printbtn')].filter((b) => b.getClientRects().length).length,
    }));
    assert.strictEqual(JSON.stringify(r), '{"cut":0,"loose":0,"buttons":0}', s.id);
  }
});
check('Printing a whole category shows when each document is due for review', async () => {
  const { page } = await open();
  for (const cat of ['policy', 'workflow']) {
    await go(page, 'cat:' + cat);
    const t = await page.$$eval('.psdoc > .psmeta', (e) => e.map((x) => x.textContent));
    data().SOPS.filter((s) => s.cat === cat).forEach((s, i) => assert.ok(t[i].includes('review due ' + s.review), s.id));
  }
});

/* ---------- browser safety rules ---------- */
check('The page carries its browser safety rules and has no inline event handlers', async () => {
  const { page } = await open();
  const csp = await page.getAttribute('meta[http-equiv="Content-Security-Policy"]', 'content');
  for (const r of ["default-src 'none'", "connect-src 'none'", "base-uri 'none'", "form-action 'none'"]) assert.ok(csp.includes(r), r);
  assert.strictEqual(await page.getAttribute('meta[name="referrer"]', 'content'), 'no-referrer');
  assert.ok(!/\son[a-z]+="/i.test(data().html), 'an inline event handler is back');
});
