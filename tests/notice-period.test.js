/* The notice period rule added to WF-03 on 10 Dec 2026. */
const { check, data, open, go, assert } = require('./lib');

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const asDate = (s) => { const m = /^(\d{2}) (\w{3}) (\d{4})$/.exec(s || ''); return m ? new Date(+m[3], MONTHS.indexOf(m[2]), +m[1]) : null; };
const wf03 = () => data().SOPS.find((d) => d.id === 'WF-03');
const step = () => wf03().sections[0].steps.find((s) => s.t.includes('notice period has to be served'));

check('WF-03 has the notice period step right after confirming the last working day', async () => {
  const steps = wf03().sections[0].steps;
  assert.strictEqual(steps[0].t, 'Confirm the last working day');
  assert.ok(steps[1].t.includes('notice period has to be served'), 'step 2 is: ' + steps[1].t);
});

check('The notice period step states both rules: no notice on probation, notice after 6 months', async () => {
  const s = JSON.stringify(step());
  assert.ok(s.includes('currently in their probation period are not required to serve a notice period'), 'probation rule missing');
  assert.ok(s.includes('completed 6 months in the organization are required to serve the applicable notice period'), '6-month rule missing');
  assert.ok(s.includes('Experience Letter') && s.includes('relieving formalities'), 'experience letter rule missing');
});

check('The table says who serves notice and who gets an Experience Letter', async () => {
  const tbl = step().tables[0];
  assert.deepStrictEqual(tbl.cols.join(' | '), 'Where the employee stands | Notice period | Experience Letter');
  const rows = tbl.rows;
  assert.strictEqual(rows.length, 2);
  assert.ok(rows[0][0].includes('probation') && rows[0][1].includes('Not required'), 'probation row: ' + rows[0].join(' | '));
  assert.ok(rows[0][2].includes('Not issued'), 'probation gets no experience letter: ' + rows[0][2]);
  assert.ok(rows[1][0].includes('6 months') && rows[1][1].includes('Required'), 'six-month row: ' + rows[1].join(' | '));
  assert.ok(rows[1][2].includes('Issued'), 'confirmed employee gets the letter: ' + rows[1][2]);
});

check('Leaving before confirmation means no Experience Letter', async () => {
  const s = JSON.stringify(step());
  assert.ok(s.includes('leaves before they are a confirmed employee of the organization does not get an Experience Letter'),
    'the probation rule is not in the step text');
  assert.ok(s.includes('the letter follows confirmation, not the exit'), 'the note does not explain it');
});

check('The notice period rule shows on the WF-03 page, with its table and note', async () => {
  const { page, errors } = await open();
  await go(page, 'WF-03');
  const text = await page.innerText('main');
  ['Decide whether a notice period has to be served at all', 'Notice period and Experience Letter by length of service',
   'Not required to serve a notice period', 'Required to serve the applicable notice period',
   'does not receive an Experience Letter', 'What the notice period unlocks after 6 months'].forEach((bit) => assert.ok(text.includes(bit), 'not on the page: ' + bit));
  assert.ok(!text.includes('**'), 'raw ** shown on the page');
  assert.deepStrictEqual(errors, []);
});

check('Searching for notice period, probation and experience letter finds WF-03', async () => {
  const { page, errors } = await open();
  for (const term of ['notice period', 'Experience Letter', 'relieving formalities']) {
    await page.fill('#q', term);
    await page.waitForTimeout(300);
    assert.ok((await page.innerText('main')).includes('WF-03'), 'search for "' + term + '" did not find WF-03');
  }
  assert.deepStrictEqual(errors, []);
});

check('The two new home page shortcuts are listed and open WF-03', async () => {
  const { page, errors } = await open();
  await go(page, 'home');
  for (const bit of ['on probation has resigned', 'experience letter']) {
    const s = data().SITUATIONS.find((x) => x.q.toLowerCase().includes(bit.toLowerCase()));
    assert.ok(s, 'shortcut missing: ' + bit);
    assert.strictEqual(s.to, 'WF-03');
    const row = page.locator('.sitrow', { hasText: s.q });
    assert.strictEqual(await row.count(), 1, 'not shown on the home page: ' + s.q);
    await row.first().click();
    assert.strictEqual(await page.evaluate(() => state.view + ':' + state.id), 'doc:WF-03', 'did not open WF-03 from: ' + s.q);
    await go(page, 'home');
  }
  assert.deepStrictEqual(errors, []);
});

check('WF-03 is at least version 1.8, effective no earlier than 11 Dec 2026, and the store stamp is not older', async () => {
  assert.ok(parseFloat(wf03().version) >= 1.8, 'WF-03 version is ' + wf03().version);
  /* WF-03 is edited often, so pin the floor, not the exact day: a later date is a later update. */
  assert.ok(asDate(wf03().effective) >= asDate('11 Dec 2026'), 'WF-03 effective is ' + wf03().effective);
  assert.ok(asDate(wf03().review) >= asDate('11 Jun 2027'), 'WF-03 review is ' + wf03().review);
  /* The store stamp moves on with every later change, so check it is not older, not that it is equal. */
  assert.ok(asDate(data().STORE_UPDATED) >= asDate(wf03().effective),
    'store updated ' + data().STORE_UPDATED + ' is older than WF-03 effective ' + wf03().effective);
});
