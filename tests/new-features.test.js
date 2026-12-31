/* Deeper checks on the last fix round: addresses/history, admin mode, search clearing, keyboard, two tabs. */
const { check, data, open, go, assert, URL } = require('./lib');

const KEY = 'purview_store_room_apps';
const D = data();
const _t = (p) => p.setDefaultTimeout && p.setDefaultTimeout(4000);
const sleep = (p, ms = 150) => p.waitForTimeout(ms);
const where = (p) => p.evaluate(() => state.view + ':' + state.id);
const hash = (p) => p.evaluate(() => location.hash);
const search = (p) => p.evaluate(() => location.search);
async function visit(page, suffix) { await page.goto(URL + suffix); await sleep(page, 200); }
async function newTab(context, suffix) {
  const p = await context.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL + suffix); await sleep(p, 200); p.errs = errs; return p;
}
async function editApp(page, key, v) {
  await page.click('[data-act="edit"][data-key="' + key + '"]');
  if (v.status) await page.click('.stbtn[data-val="' + v.status + '"]');
  if (v.link !== undefined) await page.fill('#ed-link', v.link);
  if (v.desc !== undefined) await page.fill('#ed-desc', v.desc);
}
const appCard = (page, name) => page.locator('.appcard').filter({ has: page.locator('h3', { hasText: new RegExp('^' + name + '$') }) });

/* ============ 1. Addresses and history ============ */

check('A document address opened in a brand-new tab shows that document with its own sidebar entry highlighted', async () => {
  const { page, context } = await open({ admin: false });
  const p = await newTab(context, '#WF-04');
  assert.strictEqual(await where(p), 'doc:WF-04');
  assert.strictEqual(await p.locator('.navitem.active').getAttribute('data-go'), 'WF-04');
  assert.deepStrictEqual(p.errs, []);
});

check('After Back twice and then opening a new document, Forward is gone and Back returns to the right place', async () => {
  const { page } = await open({ admin: false });
  await go(page, 'cat:policy'); await go(page, 'PL-01'); await go(page, 'PL-02');
  await page.goBack(); await sleep(page); await page.goBack(); await sleep(page);
  assert.strictEqual(await where(page), 'cat:policy');
  await go(page, 'WF-03');
  await page.goForward(); await sleep(page);
  assert.strictEqual(await where(page), 'doc:WF-03', 'Forward must not resurrect old entries');
  await page.goBack(); await sleep(page);
  assert.strictEqual(await where(page), 'cat:policy');
});

check('Reloading on a document address keeps that document and its address', async () => {
  const { page } = await open({ admin: false });
  await go(page, 'PL-05');
  await page.reload(); await sleep(page, 250);
  assert.strictEqual(await where(page), 'doc:PL-05');
  assert.strictEqual(await hash(page), '#PL-05');
});

check('An address with only a trailing # or #home opens the home page', async () => {
  const { page, errors } = await open({ admin: false });
  for (const s of ['#', '#home']) {
    await visit(page, s);
    assert.strictEqual(await where(page), 'home:null', s);
  }
  assert.deepStrictEqual(errors, []);
});

check('A category address with the admin query in front (?admin=1#cat:apps) opens the applications page with Edit buttons', async () => {
  const { page } = await open({ admin: false });
  await visit(page, '?admin=1#cat:apps');
  assert.strictEqual(await where(page), 'cat:apps');
  assert.strictEqual(await page.locator('.editbtn').count(), D.APPS.length);
});

check('A lower-case document address (#pl-03) still opens PL-03', async () => {
  const { page } = await open({ admin: false });
  await visit(page, '#pl-03');
  assert.strictEqual(await where(page), 'doc:PL-03', 'people type and paste addresses in any case');
});

check('A lower-case category address (#cat:Policy / #CAT:APPS) still opens that category', async () => {
  const { page } = await open({ admin: false });
  await visit(page, '#cat:POLICY');
  assert.strictEqual(await where(page), 'cat:policy');
});

check('An address with a percent escape that decodes to a real document (#%50L-03) opens it', async () => {
  const { page, errors } = await open({ admin: false });
  await visit(page, '#%50L-03');
  assert.strictEqual(await where(page), 'doc:PL-03');
  assert.deepStrictEqual(errors, []);
});

check('An address containing a space or odd escapes opens home without errors and the page still works', async () => {
  const { page, errors } = await open({ admin: false });
  for (const s of ['#PL 03', '#%20', '#cat:', '#PL-03#WF-01', '#__proto__', '#constructor', '#cat:constructor', '#cat:__proto__']) {
    await visit(page, s);
    assert.strictEqual(await where(page), 'home:null', s);
  }
  for (const s of ['#PL-03%20%20', '#%20PL-03']) {   // stray spaces around a real name are ignored
    await visit(page, s);
    assert.strictEqual(await where(page), 'doc:PL-03', s);
  }
  await page.locator('.navitem[data-go="PL-02"]').click(); await sleep(page);
  assert.strictEqual(await where(page), 'doc:PL-02');
  assert.deepStrictEqual(errors, []);
});

check('Going home from a document leaves a clean address (no # and no stray text)', async () => {
  const { page } = await open({ admin: false });
  await go(page, 'WF-02');
  await page.locator('.crumb a[data-go="home"]').click(); await sleep(page);
  assert.strictEqual(await where(page), 'home:null');
  assert.strictEqual(page.url().split('?')[0], URL);
  assert.ok(!page.url().includes('#'));
});

check('Clicking a cross-reference link in a document updates the address and shows the target', async () => {
  const { page } = await open({ admin: false });
  let found = null;
  for (const s of D.SOPS) {
    await go(page, s.id);
    const x = page.locator('#main a.xref').first();
    if (await x.count()) { found = { from: s.id, to: (await x.getAttribute('data-go')) }; await x.click(); await sleep(page); break; }
  }
  assert.ok(found, 'no cross-reference found in any document');
  assert.strictEqual(await where(page), 'doc:' + found.to);
  assert.strictEqual(await hash(page), '#' + found.to);
  await page.goBack(); await sleep(page);
  assert.strictEqual(await where(page), 'doc:' + found.from, 'Back from a cross-referenced document returns to the one you came from');
});

check('Clicking a "What do I do when" shortcut updates the address, and Back returns home', async () => {
  const { page } = await open({ admin: false });
  const row = page.locator('.sitrow').nth(9);
  const to = await row.getAttribute('data-go');
  await row.click(); await sleep(page);
  assert.strictEqual(await hash(page), '#' + to);
  assert.strictEqual(await where(page), 'doc:' + to);
  await page.goBack(); await sleep(page);
  assert.strictEqual(await where(page), 'home:null');
  assert.strictEqual(await page.locator('.sitrow').count() > 0, true);
});

check('Search from a document and clear the box: the screen shown matches the address in the bar', async () => {
  const { page } = await open({ admin: false });
  await go(page, 'PL-03');
  await page.fill('#q', 'leave'); await sleep(page);
  assert.strictEqual(await where(page), 'search:PL-03');
  await page.fill('#q', ''); await sleep(page);
  const w = await where(page), h = await hash(page);
  const shown = w.startsWith('doc:') ? '#' + w.slice(4) : w.startsWith('home') ? '' : 'other';
  assert.strictEqual(shown, h, 'screen is ' + w + ' but address is "' + h + '"');
});

check('Using Back after searching from the home page does not leave stale results or text in the box', async () => {
  const { page } = await open({ admin: false });
  await go(page, 'cat:policy');
  await page.fill('#q', 'probation'); await sleep(page);
  await page.locator('.rcard').first().click(); await sleep(page);
  await page.goBack(); await sleep(page);
  assert.strictEqual(await page.inputValue('#q'), '');
  assert.notStrictEqual(await page.evaluate(() => state.view), 'search');
  assert.strictEqual(await page.locator('#main mark').count(), 0);
});

check('Opening the same document from its own search results does not add a duplicate Back step', async () => {
  const { page } = await open({ admin: false });
  await go(page, 'PL-02');
  const before = await page.evaluate(() => history.length);
  await page.fill('#q', 'probation'); await sleep(page);
  await page.locator('.rcard[data-go="PL-02"]').first().click(); await sleep(page);
  const after = await page.evaluate(() => history.length);
  assert.strictEqual(after, before, 'history grew from ' + before + ' to ' + after + ' for the same address');
});

check('Pasting a new address by changing only the # part moves to that screen', async () => {
  const { page } = await open({ admin: false });
  await page.evaluate(() => { location.hash = '#WF-06'; }); await sleep(page);
  assert.strictEqual(await where(page), 'doc:WF-06');
  await page.evaluate(() => { location.hash = ''; }); await sleep(page);
  assert.strictEqual(await where(page), 'home:null');
});

/* ============ 2. Admin mode ============ */

check('?admin=1 survives going to a document, back home, and into a category', async () => {
  const { page } = await open();
  await go(page, 'PL-02'); assert.ok((await search(page)) === '?admin=1');
  await go(page, 'home'); assert.ok((await search(page)) === '?admin=1');
  await go(page, 'cat:apps'); assert.ok((await search(page)) === '?admin=1');
  assert.strictEqual(await page.locator('.editbtn').count(), D.APPS.length);
  await page.goBack(); await page.goBack(); await sleep(page);
  assert.strictEqual(await search(page), '?admin=1');
});

check('?admin=1 together with a #hash shows Edit on the applications page', async () => {
  const { page } = await open({ admin: false });
  await visit(page, '?admin=1#cat:apps');
  assert.strictEqual(await page.locator('.editbtn').count(), D.APPS.length);
  await visit(page, '?admin=1#PL-01');
  await go(page, 'cat:apps');
  assert.strictEqual(await page.locator('.editbtn').count(), D.APPS.length);
});

check('Admin mode on/off by address: ?admin=0, ?admin=2, ?ADMIN=1, ?admin, ?admin=1x, ?notadmin=1 hide Edit; ?x=1&admin=1 and ?admin=1&x=1 show it', async () => {
  const { page } = await open({ admin: false });
  const cases = { '?admin=0': 0, '?admin=2': 0, '?ADMIN=1': 0, '?admin': 0, '?admin=1x': 0, '?notadmin=1': 0, '?admin=true': 0, '?x=1&admin=1': 1, '?admin=1&x=1': 1 };
  for (const [q, want] of Object.entries(cases)) {
    await visit(page, q + '#cat:apps');
    const n = await page.locator('.editbtn').count();
    assert.strictEqual(n > 0 ? 1 : 0, want, q + ' showed ' + n + ' Edit buttons');
  }
});

check('A visitor cannot reach the editor by any click, even by forcing an Edit click event', async () => {
  const { page } = await open({ admin: false });
  await go(page, 'cat:apps');
  await page.evaluate(() => {
    const b = document.createElement('button'); b.setAttribute('data-act', 'edit'); b.setAttribute('data-key', 'drishti'); b.id = 'fake';
    document.querySelector('.appcard').appendChild(b); b.click();
  });
  await sleep(page);
  assert.strictEqual(await page.locator('#ed-desc').count(), 0);
  assert.strictEqual(await page.evaluate(() => state.editApp), null);
});

check('A visitor cannot reach the editor with the stored edits present or by pressing Enter on the card', async () => {
  const { page } = await open({ admin: false, storage: { [KEY]: JSON.stringify({ drishti: { status: 'planned' } }) } });
  await go(page, 'cat:apps');
  await appCard(page, 'Drishti').click().catch(() => {});
  await page.keyboard.press('Enter');
  assert.strictEqual(await page.locator('#ed-desc, .editbtn, .savebtn').count(), 0);
});

check('A change saved by an admin is a preview: the admin address shows it, the normal address keeps the published values', async () => {
  const { page, context } = await open();
  await go(page, 'cat:apps');
  const before = (await appCard(page, 'Drishti').locator('.stpill').textContent()).trim();
  await editApp(page, 'drishti', { status: 'planned', desc: 'Admin wrote this line', link: 'https://example.com/other' });
  await page.click('[data-act="save"]'); await sleep(page);
  const adm = appCard(await newTab(context, '?admin=1#cat:apps'), 'Drishti');
  assert.ok((await adm.locator('.appdesc').innerText()).includes('Admin wrote this line'), 'admin address lost the edit');
  const v = await newTab(context, '#cat:apps');
  const c = appCard(v, 'Drishti');
  assert.strictEqual((await c.locator('.stpill').textContent()).trim(), before);
  assert.ok(!(await c.innerHTML()).includes('Admin wrote this line') && !(await c.innerHTML()).includes('example.com'), 'a saved edit reached a normal reader');
  assert.strictEqual(await v.locator('.editbtn').count(), 0);
});

/* ============ 3. Search clearing ============ */

check('The search box does NOT clear and keeps focus while the person is typing, and results appear after 2 letters', async () => {
  const { page } = await open({ admin: false });
  await page.click('#q');
  await page.keyboard.type('leave', { delay: 30 });
  assert.strictEqual(await page.inputValue('#q'), 'leave');
  assert.strictEqual(await page.evaluate(() => document.activeElement.id), 'q');
  assert.strictEqual(await page.evaluate(() => state.view), 'search');
  assert.ok(await page.locator('#main mark').count() > 0);
});

check('Typing one letter on a document does not jump the page back to the top', async () => {
  const { page } = await open({ admin: false });
  await go(page, 'PL-02');
  await page.evaluate(() => window.scrollTo(0, 1500));
  await sleep(page);
  const y0 = await page.evaluate(() => scrollY);
  await page.evaluate(() => { const q = document.getElementById('q'); q.value = 'l'; q.dispatchEvent(new Event('input', { bubbles: true })); });
  await sleep(page);
  assert.ok(y0 > 500);
  assert.ok(await page.evaluate(() => scrollY) > 500, 'page scrolled to top while typing the first letter');
});

check('A sidebar link, a door, a breadcrumb and the Back button each clear the search box and highlights', async () => {
  const { page } = await open({ admin: false });
  await page.fill('#q', 'warning'); await sleep(page);
  await page.locator('.navitem[data-go="PL-01"]').click(); await sleep(page);
  assert.strictEqual(await page.inputValue('#q'), '');
  assert.strictEqual(await page.locator('#main mark').count(), 0);
  await page.fill('#q', 'warning'); await sleep(page);
  await page.locator('.navitem[data-go="cat:apps"]').click(); await sleep(page);
  assert.strictEqual(await page.inputValue('#q'), '');
  await go(page, 'home');
  await page.fill('#q', 'warning'); await sleep(page);
  await page.locator('.navitem[data-go="home"]').click(); await sleep(page);
  assert.strictEqual(await page.inputValue('#q'), '');
  await page.locator('.doorface').first().click(); await sleep(page);
  assert.strictEqual(await page.evaluate(() => state.view), 'cat');
  await go(page, 'WF-01');
  await page.fill('#q', 'warning'); await sleep(page);
  await page.goBack(); await sleep(page);
  assert.strictEqual(await page.inputValue('#q'), '', 'Back must clear the box');
  assert.notStrictEqual(await page.evaluate(() => state.view), 'search');
});

check('Searching, clearing, then searching a different word again shows fresh results with only the new highlight', async () => {
  const { page } = await open({ admin: false });
  await page.fill('#q', 'probation'); await sleep(page);
  const n1 = await page.locator('.rcard').count();
  await page.fill('#q', ''); await sleep(page);
  assert.strictEqual(await page.locator('#main mark').count(), 0);
  assert.strictEqual(await page.evaluate(() => state.view), 'home');
  await page.fill('#q', 'bereavement'); await sleep(page);
  assert.ok(await page.locator('.rcard').count() > 0);
  const marks = await page.locator('#main mark').allInnerTexts();
  assert.ok(marks.length && marks.every((m) => m.toLowerCase() === 'bereavement'), JSON.stringify(marks.slice(0, 4)));
  assert.ok(n1 > 0);
});

check('Pressing Escape in the search box clears it and leaves the results screen', async () => {
  const { page } = await open({ admin: false });
  await page.click('#q'); await page.keyboard.type('leave'); await sleep(page);
  await page.keyboard.press('Escape'); await sleep(page);
  assert.strictEqual(await page.inputValue('#q'), '');
  assert.notStrictEqual(await page.evaluate(() => state.view), 'search');
});

/* ============ 4. Keyboard ============ */

check('Tab order on a document: search box first, then sidebar entries, then main content', async () => {
  const { page } = await open({ admin: false });
  await page.goto(URL + '#PL-04'); await page.reload(); await sleep(page);   // a fresh visit, as a reader opening a shared link
  await page.evaluate(() => { document.activeElement && document.activeElement.blur(); window.scrollTo(0, 0); });
  const seen = [];
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    seen.push(await page.evaluate(() => {
      const a = document.activeElement;
      return a.id === 'q' ? 'search' : a.closest('#nav, aside') ? 'side' : a.closest('#main') ? 'main' : 'other';
    }));
  }
  const iq = seen.indexOf('search'), is = seen.indexOf('side'), im = seen.indexOf('main');
  assert.ok(iq >= 0 && is > iq, 'search before sidebar: ' + seen);
  assert.ok(im === -1 || im > is, 'sidebar before main: ' + seen);
});

check('After pressing Enter on a document card, focus is not lost to the page body', async () => {
  const { page } = await open({ admin: false });
  await go(page, 'cat:policy');
  await page.locator('.homecard').first().focus();
  await page.keyboard.press('Enter'); await sleep(page);
  assert.strictEqual(await page.evaluate(() => state.view), 'doc');
  const tag = await page.evaluate(() => document.activeElement === document.body ? 'BODY' : document.activeElement.tagName);
  assert.notStrictEqual(tag, 'BODY', 'keyboard user has lost their place after opening a document');
});

check('Space and Enter both open: situation shortcut, sidebar entry, cross-reference, breadcrumb, Previous/Next', async () => {
  const { page } = await open({ admin: false });
  const press = async (sel, key) => { await page.locator(sel).first().focus(); await page.keyboard.press(key); await sleep(page); };
  await press('.sitrow', 'Space'); assert.strictEqual(await page.evaluate(() => state.view), 'doc', 'situation + Space');
  const to = await page.evaluate(() => state.id);
  await press('.crumb a[data-go="home"]', 'Enter'); assert.strictEqual(await where(page), 'home:null', 'breadcrumb home + Enter');
  await go(page, 'PL-03');
  await press('.navitem[data-go="WF-02"]', 'Space'); assert.strictEqual(await where(page), 'doc:WF-02', 'sidebar + Space');
  await press('.nextprev .np-next', 'Enter');
  const sib = D.SOPS.filter((s) => s.cat === 'workflow'); assert.strictEqual(await where(page), 'doc:' + sib[2].id, 'next + Enter');
  await press('.nextprev a[data-go]:not(.np-next)', 'Space'); assert.strictEqual(await where(page), 'doc:' + sib[1].id, 'previous + Space');
  await press('.crumb a[data-go^="cat:"]', 'Space'); assert.strictEqual(await where(page), 'cat:workflow', 'breadcrumb category + Space');
  for (const s of D.SOPS) {
    await go(page, s.id);
    if (await page.locator('#main a.xref').count()) {
      const t = await page.locator('#main a.xref').first().getAttribute('data-go');
      await press('#main a.xref', 'Enter'); assert.strictEqual(await where(page), 'doc:' + t, 'cross reference + Enter'); break;
    }
  }
  assert.ok(to);
});

check('Enter and Space on a stage strip item, side-rail link and "Next" stage jump to that stage (wide screen)', async () => {
  const { page } = await open({ admin: false, width: 1800, height: 900 });
  await go(page, 'WF-01');
  const jump = async (sel, key, label) => {
    await page.evaluate(() => window.scrollTo(0, 0)); await sleep(page, 100);
    const target = await page.locator(sel).first().getAttribute('data-jump');
    await page.locator(sel).first().focus(); await page.keyboard.press(key); await sleep(page, 250);
    const top = await page.evaluate((id) => Math.round(document.getElementById(id).getBoundingClientRect().top), target);
    assert.ok(Math.abs(top) < 250, label + ': target is ' + top + 'px from the top');
  };
  await jump('.fstep[data-jump$="-s3"]', 'Enter', 'stage strip + Enter');
  await jump('.srlink[data-jump$="-s4"]', 'Space', 'side rail + Space');
  await jump('.nextstage[data-jump$="-s3"]', 'Enter', 'next stage + Enter');
});

check('Space and Enter typed in the search box type text; they never navigate', async () => {
  const { page } = await open({ admin: false });
  await go(page, 'PL-03');
  await page.click('#q');
  await page.keyboard.type('sick leave'); await sleep(page);
  await page.keyboard.press('Enter'); await sleep(page);
  assert.strictEqual(await page.inputValue('#q'), 'sick leave');
  assert.strictEqual(await page.evaluate(() => state.view), 'search');
});

check('Space and Enter typed in the editor fields stay in the field and do not navigate or close the editor', async () => {
  const { page } = await open();
  await go(page, 'cat:apps');
  await editApp(page, 'drishti', {});
  await page.click('#ed-desc'); await page.keyboard.press('Control+End');
  await page.keyboard.type(' two words'); await page.keyboard.press('Enter'); await page.keyboard.type('next line');
  await page.click('#ed-link'); await page.keyboard.press('End'); await page.keyboard.type(' ');
  await page.keyboard.press('Enter'); await sleep(page);
  assert.strictEqual(await page.evaluate(() => state.view + ':' + state.editApp), 'cat:drishti');
  assert.ok((await page.inputValue('#ed-desc')).endsWith(' two words\nnext line'));
});

check('The focused element after Tab always has a visible focus outline or ring', async () => {
  const { page } = await open({ admin: false });
  const bad = [];
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab');
    const r = await page.evaluate(() => {
      const a = document.activeElement, s = getComputedStyle(a);
      const ring = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || (s.boxShadow && s.boxShadow !== 'none') || s.borderColor !== undefined && false;
      return { ok: !!ring, d: (a.id || a.className || a.tagName) };
    });
    if (!r.ok) bad.push(r.d);
  }
  assert.deepStrictEqual(bad, [], 'no visible focus style on: ' + bad.join(', '));
});

/* ============ 5. Two tabs and storage ============ */

check('An edit saved in one tab appears in another admin tab that is on the applications page, without reload', async () => {
  const { page: a, context } = await open();
  await go(a, 'cat:apps');
  const b = await newTab(context, '?admin=1'); await go(b, 'cat:apps');
  await editApp(a, 'drishti', { desc: 'Written in tab A' });
  await a.click('[data-act="save"]');
  await sleep(b, 300);
  assert.ok((await appCard(b, 'Drishti').locator('.appdesc').innerText()).includes('Written in tab A'));
});

check('A search result list in another tab also shows the edited description without reload', async () => {
  const { page: a, context } = await open();
  await go(a, 'cat:apps');
  const b = await newTab(context, '?admin=1'); await b.fill('#q', 'zebrafish'); await sleep(b);
  await editApp(a, 'drishti', { desc: 'Now mentions zebrafish here' });
  await a.click('[data-act="save"]');
  await sleep(b, 300);
  assert.ok(await b.locator('.rcard').count() > 0, 'edited text is not searchable in the other tab until reload');
});

check('A half-typed edit in tab B is kept when tab A saves a different app', async () => {
  const { page: a, context } = await open();
  await go(a, 'cat:apps');
  const b = await newTab(context, '?admin=1'); await go(b, 'cat:apps');
  await editApp(b, 'gurukul', { desc: 'half typed in B' });
  await editApp(a, 'drishti', { status: 'planned' }); await a.click('[data-act="save"]');
  await sleep(b, 300);
  assert.strictEqual(await b.inputValue('#ed-desc'), 'half typed in B');
  await b.click('[data-act="save"]'); await sleep(b);
  const s = JSON.parse(await b.evaluate((k) => localStorage.getItem(k), KEY));
  assert.ok(s.drishti && s.drishti.status === 'planned', 'A\'s save lost: ' + JSON.stringify(s));
  assert.ok(s.gurukul && s.gurukul.desc === 'half typed in B');
});

check('A half-typed edit in tab B survives a save in tab A of the SAME app being edited elsewhere (cancel then shows A\'s saved text)', async () => {
  const { page: a, context } = await open();
  await go(a, 'cat:apps');
  const b = await newTab(context, '?admin=1'); await go(b, 'cat:apps');
  await editApp(b, 'drishti', { desc: 'draft in B' });
  await editApp(a, 'drishti', { desc: 'saved in A' }); await a.click('[data-act="save"]');
  await sleep(b, 300);
  assert.strictEqual(await b.inputValue('#ed-desc'), 'draft in B');
  await b.click('[data-act="cancel"]'); await sleep(b);
  assert.ok((await appCard(b, 'Drishti').locator('.appdesc').innerText()).includes('saved in A'));
});

check('Broken stored data of many shapes never breaks the page and the app shows its normal values', async () => {
  const shapes = ['not json', '[1,2,3]', 'null', '"text"', '{"drishti":"x"}', '{"drishti":{"status":"bogus","link":"javascript:alert(1)","desc":5}}', '{"__proto__":{"status":"planned"}}', '{"drishti":null}', ''];
  for (const raw of shapes) {
    const { page, errors } = await open({ admin: false, storage: { [KEY]: raw } });
    await go(page, 'cat:apps');
    assert.strictEqual(await page.locator('.appcard').count(), D.APPS.length, JSON.stringify(raw));
    const c = appCard(page, 'Drishti');
    const src = D.APPS.find((x) => x.key === 'drishti');
    assert.strictEqual((await c.locator('.appdesc').innerText()).trim(), src.desc, JSON.stringify(raw));
    assert.strictEqual(await page.locator('a.applink[href^="javascript"]').count(), 0);
    assert.deepStrictEqual(errors, [], JSON.stringify(raw));
  }
});

check('After broken stored data, an admin can still save an edit and it survives reload', async () => {
  const { page: p0, context } = await open({ storage: { [KEY]: '{{{ broken' } });
  await go(p0, 'cat:apps');
  await editApp(p0, 'drishti', { desc: 'Recovered fine' });
  await p0.click('[data-act="save"]'); await sleep(p0);
  /* a fresh tab (the first page re-plants the broken data on every load) */
  const page = await newTab(context, '?admin=1#cat:apps');
  assert.ok((await appCard(page, 'Drishti').locator('.appdesc').innerText()).includes('Recovered fine'));
});

check('An edit saved by an admin survives reload and is still there after reopening by document address and back', async () => {
  const { page } = await open();
  await go(page, 'cat:apps');
  await editApp(page, 'gurukul', { status: 'building', link: 'example.test/x' });
  await page.click('[data-act="save"]'); await sleep(page);
  await go(page, 'PL-01'); await page.goBack(); await sleep(page);
  assert.strictEqual((await appCard(page, 'Purview Gurukul').locator('.stpill').textContent()).trim(), 'In development');
  await page.reload(); await sleep(page, 250); await go(page, 'cat:apps');
  assert.strictEqual(await appCard(page, 'Purview Gurukul').locator('a.applink').getAttribute('href'), 'https://example.test/x');
});

check('Clearing the saved edits in another tab (storage cleared) puts original values back without reload', async () => {
  const { page: a, context } = await open({ storage: { [KEY]: JSON.stringify({ drishti: { status: 'planned' } }) } });
  await go(a, 'cat:apps');
  assert.strictEqual((await appCard(a, 'Drishti').locator('.stpill').textContent()).trim(), 'Planned');
  const b = await newTab(context, '');
  await b.evaluate((k) => localStorage.removeItem(k), KEY);
  // The message between tabs is not instant, and on a busy machine it can take
  // a while, so wait for the value to arrive rather than for a fixed time.
  let pill = '';
  for (let i = 0; i < 160; i++) {
    pill = (await appCard(a, 'Drishti').locator('.stpill').textContent()).trim();
    if (pill === 'Live') break;
    await sleep(a, 250);
  }
  assert.strictEqual(pill, 'Live', 'the other tab cleared the saved edits but this tab still shows ' + pill);
});

check('Clicking a door during its opening animation and then another link does not get hijacked a second later', async () => {
  const { page } = await open({ admin: false, reducedMotion: 'no-preference' });
  await page.locator('.doorface').first().click();
  await page.locator('.navitem[data-go="PL-02"]').click();
  await page.waitForTimeout(1600);
  assert.strictEqual(await where(page), 'doc:PL-02', 'the delayed door navigation overrode the later choice');
});
