/* The leave application, attendance verification and correction guidelines
   added to PL-02 on 09 Dec 2026 (Sections F to I). */
const { check, data, open, go, assert } = require('./lib');

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const asDate = (s) => { const m = /^(\d{2}) (\w{3}) (\d{4})$/.exec(s || ''); return m ? new Date(+m[3], MONTHS.indexOf(m[2]), +m[1]) : null; };
const pl02 = () => data().SOPS.find((d) => d.id === 'PL-02');
const sec = (letter) => pl02().sections.find((s) => (s.name || '').startsWith(letter + '.'));
const words = (s) => JSON.stringify(s);

check('PL-02 has the four new sections F to I in order after the attendance discrepancy section', async () => {
  const letters = pl02().sections.map((s) => s.name.slice(0, 2)).join(' ');
  assert.strictEqual(letters, 'A. B. C. D. E. F. G. H. I.');
});

check('Section F states the leave timeline, the date and type check, the no-adjustment rule and the December 2026 cut-off', async () => {
  const f = words(sec('F'));
  assert.ok(f.includes('submitted and approved within the applicable timelines'), 'timeline rule missing');
  assert.ok(f.includes('verifying the leave dates') && f.includes('correct leave type is selected'), 'date and type rule missing');
  assert.ok(f.includes('will not be considered for adjustment in the subsequent payroll cycle'), 'no-adjustment rule missing');
  assert.ok(f.includes('December 2026') && f.includes('retrospective adjustment'), 'December 2026 cut-off missing');
});

check('Section G tells employees and reporting managers to check HROne and fix discrepancies before payroll closure', async () => {
  const g = words(sec('G'));
  assert.ok(g.includes('verify attendance records in HROne against actual attendance'), 'HROne check missing');
  assert.ok(g.includes('reported and corrected before payroll closure'), 'payroll closure rule missing');
});

check('Section H runs the five steps from verifying attendance to adding approved OT next month', async () => {
  const h = sec('H');
  assert.strictEqual(h.steps.length, 5);
  const s = words(h);
  ['attendance records', 'salary slip', 'HROne system glitch', 'compensatory overtime', 'manual attendance sheet']
    .forEach((bit) => assert.ok(s.includes(bit), 'missing: ' + bit));
  assert.ok(s.includes('Sasha'), 'approval from Sasha missing');
});

check('Section I ends with an HROne ticket and an email to Neena listing all four required details', async () => {
  const i = sec('I');
  const s = words(i);
  assert.ok(s.includes('ticket must be raised in HROne'), 'HROne ticket missing');
  assert.ok(s.includes('Neena'), 'email to Neena missing');
  const last = i.steps[i.steps.length - 1];
  const rows = last.tables[0].rows.map((r) => r[0]);
  assert.strictEqual(rows.length, 4);
  ['Employee Name and Employee ID', 'Affected dates', 'Number of leave days to be credited', 'Supporting attendance and leave records']
    .forEach((bit) => assert.ok(rows.some((r) => r.includes(bit)), 'email detail missing: ' + bit));
});

check('All four new sections show on the PL-02 page with their steps and the email table', async () => {
  const { page, errors } = await open();
  await go(page, 'PL-02');
  const text = await page.innerText('main');
  ['F. Applying for leave', 'G. Verifying attendance in HROne',
   'H. Salary deducted because of an HROne or attendance error',
   'I. Leave wrongly deducted, or leave balance not credited'].forEach((n) => assert.ok(text.includes(n), 'not on the page: ' + n));
  assert.ok(text.includes('What the email to Neena must include'), 'email table not shown');
  assert.ok(!text.includes('**'), 'raw ** shown on the page');
  assert.deepStrictEqual(errors, []);
});

check('The three new home page shortcuts are listed and open PL-02', async () => {
  const { page, errors } = await open();
  await go(page, 'home');
  const wanted = ['forgot to apply for a leave', 'HROne or attendance error', 'wrongly deducted or not credited'];
  for (const bit of wanted) {
    const s = data().SITUATIONS.find((x) => x.q.includes(bit));
    assert.ok(s, 'shortcut missing: ' + bit);
    assert.strictEqual(s.to, 'PL-02');
    const row = page.locator('.sitrow', { hasText: s.q });
    assert.strictEqual(await row.count(), 1, 'not shown on the home page: ' + s.q);
    await row.first().click();
    assert.strictEqual(await page.evaluate(() => state.view + ':' + state.id), 'doc:PL-02', 'did not open PL-02 from: ' + s.q);
    await go(page, 'home');
  }
  assert.deepStrictEqual(errors, []);
});

check('Searching for HROne, payroll cut-off and Neena finds the new rules', async () => {
  const { page, errors } = await open();
  for (const term of ['HROne', 'payroll closure', 'Neena', 'compensatory overtime']) {
    await page.fill('#q', term);
    await page.waitForTimeout(300);
    const text = await page.innerText('main');
    assert.ok(/PL-02/.test(text), 'search for "' + term + '" did not find PL-02');
  }
  assert.deepStrictEqual(errors, []);
});

check('Printing PL-02 includes every new section, its steps and the email table', async () => {
  const { page, errors } = await open();
  await go(page, 'PL-02');
  const print = await page.evaluate(() => { const el = document.querySelector('.printonly, #print, .print'); return el ? el.innerText : document.body.innerText; });
  ['F. Applying for leave', 'G. Verifying attendance in HROne', 'H. Salary deducted', 'I. Leave wrongly deducted',
   'What the email to Neena must include', 'Supporting attendance and leave records']
    .forEach((bit) => assert.ok(print.includes(bit), 'missing from print: ' + bit));
  assert.deepStrictEqual(errors, []);
});

check('PL-02 is at least version 1.8, effective no earlier than 09 Dec 2026, and the store stamp is not older', async () => {
  assert.ok(parseFloat(pl02().version) >= 1.8, 'PL-02 version is ' + pl02().version);
  /* PL-02 is updated often, so pin the floor, not the exact day: a later date is a later update, not a fault. */
  assert.ok(asDate(pl02().effective) >= asDate('09 Dec 2026'), 'PL-02 effective is ' + pl02().effective);
  assert.ok(asDate(pl02().review) >= asDate('09 Jun 2027'), 'PL-02 review is ' + pl02().review);
  /* The store stamp moves on with every later change, so check it is not older, not that it is equal. */
  assert.ok(asDate(data().STORE_UPDATED) >= asDate(pl02().effective),
    'store updated ' + data().STORE_UPDATED + ' is older than PL-02 effective ' + pl02().effective);
});
