/* The HR system is called HROne everywhere, after the rename on 11 Dec 2026. */
const { check, data, open, go, assert } = require('./lib');

check('No document, shortcut or application still calls the HR system "HR1"', async () => {
  const d = data();
  const hit = [];
  const scan = (label, obj) => { if (/\bHR1\b/.test(JSON.stringify(obj))) hit.push(label); };
  d.SOPS.forEach((doc) => scan(doc.id, doc));
  scan('applications', d.APPS);
  scan('shortcuts', d.SITUATIONS);
  assert.deepStrictEqual(hit, [], 'still says HR1: ' + hit.join(', '));
});

check('The access checklists in WF-02 and WF-03 list "HROne access"', async () => {
  const d = data();
  ['WF-02', 'WF-03'].forEach((id) => {
    const doc = d.SOPS.find((x) => x.id === id);
    assert.ok(JSON.stringify(doc).includes('HROne access'), id + ' does not list HROne access');
  });
});

check('WF-07 names HROne in the credentialing escalation row', async () => {
  const wf07 = data().SOPS.find((x) => x.id === 'WF-07');
  assert.ok(JSON.stringify(wf07).includes('HROne, email and the rest'), 'WF-07 does not name HROne');
});

check('The word HR1 is nowhere in the page text a reader can see', async () => {
  const { page, errors } = await open();
  for (const id of ['WF-02', 'WF-03', 'WF-07']) {
    await go(page, id);
    const text = await page.innerText('main');
    assert.ok(!/\bHR1\b/.test(text), id + ' still shows HR1 on screen');
    assert.ok(text.includes('HROne'), id + ' does not show HROne on screen');
  }
  assert.deepStrictEqual(errors, []);
});

check('Searching for HROne finds the renamed documents', async () => {
  const { page, errors } = await open();
  await page.fill('#q', 'HROne');
  await page.waitForTimeout(350);
  const text = await page.innerText('main');
  ['WF-02', 'WF-03', 'WF-07', 'PL-02'].forEach((id) => assert.ok(text.includes(id), 'search for HROne did not find ' + id));
  assert.deepStrictEqual(errors, []);
});
