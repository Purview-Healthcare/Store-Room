/* The leave swapping rule added to PL-02 Section B on 22 Dec 2026. */
const { check, data, open, go, assert } = require('./lib');

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const asDate = (s) => { const m = /^(\d{2}) (\w{3}) (\d{4})$/.exec(s || ''); return m ? new Date(+m[3], MONTHS.indexOf(m[2]), +m[1]) : null; };
const pl02 = () => data().SOPS.find((d) => d.id === 'PL-02');
const sectionB = () => pl02().sections.find((s) => s.name.startsWith('B.'));
const step = () => sectionB().steps.find((s) => s.t.includes('one leave swap per month'));

check('PL-02 Section B has the leave swap step right after the coverage step', async () => {
  const steps = sectionB().steps;
  const i = steps.findIndex((s) => s.t.includes('one leave swap per month'));
  assert.ok(i > 0, 'the leave swap step is not in Section B');
  assert.ok(steps[i - 1].t.includes('allow swaps within the month'),
    'the step before it is: ' + steps[i - 1].t);
});

check('The step states all three rules the owner gave', async () => {
  const s = JSON.stringify(step());
  assert.ok(s.includes('swap an already approved leave only once per month'), 'the once-a-month rule is missing');
  assert.ok(s.includes('Both half-day and full-day leave swaps are counted as one swap'), 'the half-day rule is missing');
  assert.ok(s.includes('obtain TL approval before making any change to their approved leave schedule'), 'the TL approval rule is missing');
});

check('The table counts a half day and a full day as the same one swap', async () => {
  const tbl = step().tables[0];
  assert.deepStrictEqual(tbl.cols.join(' | '), 'What the employee does | Does it count as the swap | What has to happen first');
  assert.strictEqual(tbl.rows.length, 4, 'the table has ' + tbl.rows.length + ' rows');
  const full = tbl.rows.find((r) => r[0].includes('full-day'));
  const half = tbl.rows.find((r) => r[0].includes('half-day'));
  assert.ok(full[1].startsWith('**Yes.**'), 'a full day swap does not count: ' + full[1]);
  assert.ok(half[1].startsWith('**Yes.**'), 'a half day swap does not count: ' + half[1]);
  assert.ok(half[1].includes('exactly the same as a full day'), 'the half day row does not say it counts the same: ' + half[1]);
  tbl.rows.forEach((r) => assert.ok(r.length === 3, 'a row has ' + r.length + ' cells: ' + r.join(' | ')));
});

check('A second swap in the same month, and a date changed without asking, are both refused', async () => {
  const tbl = step().tables[0];
  const second = tbl.rows.find((r) => r[0].includes('second change'));
  const noAsk = tbl.rows.find((r) => r[0].includes('without asking'));
  assert.ok(second[1].includes('not allowed'), 'a second swap is not refused: ' + second[1]);
  assert.ok(noAsk[1].includes('not allowed'), 'an unapproved change is not refused: ' + noAsk[1]);
  assert.ok(noAsk[1].includes('LWP'), 'an unapproved change is not tied to the LWP rule: ' + noAsk[1]);
});

check('Every row that allows a change asks for written TL approval first', async () => {
  step().tables[0].rows
    .filter((r) => r[1].startsWith('**Yes.**') || r[0].includes('without asking'))
    .forEach((r) => assert.ok(/TL approval, in writing, before the date is changed/.test(r[2]),
      'this row does not ask for TL approval first: ' + r.join(' | ')));
});

check('The note keeps a swap apart from an extension', async () => {
  const note = step().note;
  assert.ok(note, 'the step has no note');
  assert.ok(note.h.includes('three different things'), 'note heading is: ' + note.h);
  assert.ok(note.x.includes('once a month'), 'the note does not repeat the once-a-month limit');
  assert.ok(note.x.includes('Handle extensions properly'), 'the note does not point at the extension step');
  assert.ok(sectionB().steps.some((s) => s.t === 'Handle extensions properly'),
    'the note points at a step that does not exist');
});

check('The older coverage step now points at the once-a-month limit', async () => {
  const prev = sectionB().steps.find((s) => s.t.includes('allow swaps within the month'));
  assert.ok(prev.d.includes('allowed only once a month'),
    'the coverage step still reads as though swaps are unlimited');
  assert.ok(/you approve it before the date is changed/.test(prev.d),
    'the coverage step does not say the supervisor approves the swap first');
});

check('The leave swap rule shows on the PL-02 page, with its table and note', async () => {
  const { page, errors } = await open();
  await go(page, 'PL-02');
  const text = await page.innerText('main');
  ['Allow only one leave swap per month',
   'swap an already approved leave only once per month',
   'Both half-day and full-day leave swaps are counted as one swap',
   'obtain TL approval before making any change',
   'What counts as the one swap for the month',
   'A swap, an extension and a cancellation are three different things',
  ].forEach((bit) => assert.ok(text.includes(bit), 'not on the page: ' + bit));
  assert.ok(!text.includes('**'), 'raw ** shown on the page');
  assert.deepStrictEqual(errors, []);
});

check('Searching for leave swap and swapping finds PL-02', async () => {
  const { page, errors } = await open();
  for (const term of ['swap', 'leave swap', 'approved leave schedule']) {
    await page.fill('#q', term);
    await page.waitForTimeout(300);
    assert.ok((await page.innerText('main')).includes('PL-02'), 'search for "' + term + '" did not find PL-02');
  }
  assert.deepStrictEqual(errors, []);
});

check('The new home page shortcut is listed and opens PL-02', async () => {
  const { page, errors } = await open();
  await go(page, 'home');
  const s = data().SITUATIONS.find((x) => x.q === 'Someone wants to change a leave that is already approved');
  assert.ok(s, 'the shortcut is missing');
  assert.strictEqual(s.to, 'PL-02');
  const row = page.locator('.sitrow', { hasText: s.q });
  assert.strictEqual(await row.count(), 1, 'not shown on the home page');
  await row.first().click();
  assert.strictEqual(await page.evaluate(() => state.view + ':' + state.id), 'doc:PL-02', 'did not open PL-02');
  assert.deepStrictEqual(errors, []);
});

check('PL-02 is at least version 2.0, effective no earlier than 22 Dec 2026, and the store stamp is not older', async () => {
  assert.ok(parseFloat(pl02().version) >= 2.0, 'PL-02 version is ' + pl02().version);
  /* PL-02 is updated often, so pin the floor, not the exact day: a later date is a later update, not a fault. */
  assert.ok(asDate(pl02().effective) >= asDate('22 Dec 2026'), 'PL-02 effective is ' + pl02().effective);
  assert.ok(asDate(pl02().review) >= asDate('22 Jun 2027'), 'PL-02 review is ' + pl02().review);
  /* The store stamp moves on with every later change, so check it is not older, not that it is equal. */
  assert.ok(asDate(data().STORE_UPDATED) >= asDate(pl02().effective),
    'store updated ' + data().STORE_UPDATED + ' is older than PL-02 effective ' + pl02().effective);
});

check('The summary line for PL-02 mentions swapping an approved leave', async () => {
  assert.ok(pl02().short.includes('swapping an already approved leave'),
    'PL-02 summary does not mention swaps: ' + pl02().short);
});

check('No text added for the leave swap rule uses an em dash', async () => {
  const s = JSON.stringify(step()) + JSON.stringify(sectionB().steps.find((x) => x.t.includes('allow swaps within the month')));
  assert.ok(!s.includes('\u2014'), 'an em dash is in the new leave swap text');
});

check('The step says in so many words that the TL is the Supervisor', async () => {
  const s = JSON.stringify(step());
  assert.ok(s.includes('The TL is the same person as the Supervisor named everywhere else in this policy'),
    'the step does not say the TL and the Supervisor are the same person');
  assert.strictEqual(step().who, 'Employee \u2192 Supervisor (TL)', 'the role label is: ' + step().who);
});
