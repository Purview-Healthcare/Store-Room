/* One word per person: the WF-07 L2 escalation and the PL-02 Section F-I wording, 26 Dec 2026.
   At Purview the TL, the team lead and the reporting manager are all the supervisor. */
const { check, data, open, go, assert } = require('./lib');

const doc = (id) => data().SOPS.find((d) => d.id === id);
const wf07 = () => doc('WF-07');
const pl02 = () => doc('PL-02');
const matrix = () => wf07().sections.find((s) => s.name.startsWith('A.'));
const l2 = () => matrix().rows.find((r) => /^L2\./.test(r[0]));
const words = (o) => JSON.stringify(o);

check('WF-07 level 2 escalates the supervisor up to the Manager, not back to themselves', async () => {
  assert.strictEqual(l2()[0], 'L2. Supervisor \u2192 Manager', 'the L2 level reads: ' + l2()[0]);
  assert.strictEqual(l2()[3 - 1], 'Manager', 'the L2 route reads: ' + l2()[2]);
  assert.ok(!/\bTL\b|Team Lead/.test(l2().join(' ')), 'the L2 row still names the TL: ' + l2().join(' | '));
});

check('The things that go to level 2 are unchanged: salary, leaves, conflict, credentialing', async () => {
  const trigger = l2()[1];
  ['salary related issue', 'within 30 days of the salary slip', 'serious conflict related issue',
   'credentialing related issue', 'HROne, email and the rest', 'any issue with their leaves',
  ].forEach((bit) => assert.ok(trigger.includes(bit), 'the L2 trigger lost: ' + bit));
  assert.strictEqual(l2()[3], '1 business day', 'the L2 SLA changed');
});

check('The escalation matrix says why level 2 goes to the Manager', async () => {
  assert.ok(matrix().note.includes('the Supervisor and the Team Lead are the same person'),
    'the matrix note does not explain the level 2 route');
  assert.ok(/upwards to the Manager, not sideways/.test(matrix().note),
    'the matrix note does not say the escalation goes upwards');
});

check('No level of the WF-07 matrix routes to the same person it comes from', async () => {
  const same = { TL: 'Supervisor', 'Team Lead': 'Supervisor' };
  matrix().rows.forEach((r) => {
    const from = (/^(?:L\d\.\s*)?([^\u2192]+?)\s*\u2192/.exec(r[0]) || [])[1];
    if (!from) return;
    const to = r[2];
    const norm = (x) => (same[x.trim()] || x.trim());
    assert.notStrictEqual(norm(from), norm(to),
      'this level escalates to the same person it comes from: ' + r[0] + ' -> ' + to);
  });
});

check('WF-07 salary issues go to the Supervisor and Manager, so the next step follows on', async () => {
  const d = wf07().sections.find((s) => s.name.startsWith('D.'));
  const mail = d.steps.find((s) => s.t.includes('with the salary slip'));
  assert.strictEqual(mail.who, 'Employee \u2192 Supervisor and Manager', 'the who label reads: ' + mail.who);
  assert.ok(mail.d.includes('**Supervisor and Manager**'), 'the step text still names the Team Lead');
  const fwd = d.steps.find((s) => s.t.includes('forward to HR'));
  assert.ok(fwd.d.includes('The supervisor will'), 'the follow-on step no longer refers to the supervisor');
});

check('WF-07 no longer lists the supervisor twice in who it applies to', async () => {
  assert.strictEqual(wf07().applies, 'Billers, Supervisors, Managers', 'applies reads: ' + wf07().applies);
});

check('The only Team Lead left in WF-07 is the line explaining that it means the supervisor', async () => {
  const hits = words(wf07()).match(/[Tt]eam [Ll]eads?/g) || [];
  assert.strictEqual(hits.length, 1, 'WF-07 names the Team Lead ' + hits.length + ' times');
  assert.ok(matrix().note.includes('Team Lead'), 'the one mention is not the explaining note');
});

check('PL-02 calls the approver the supervisor in every section, A to I', async () => {
  const hits = words(pl02().sections).match(/[Rr]eporting [Mm]anagers?/g) || [];
  assert.deepStrictEqual(hits, [], 'PL-02 sections still say reporting manager ' + hits.length + ' times');
});

check('PL-02 Sections F to I now carry supervisor who labels', async () => {
  ['F', 'G', 'H', 'I'].forEach((letter) => {
    const sec = pl02().sections.find((s) => s.name.startsWith(letter + '.'));
    assert.ok(sec, 'section ' + letter + ' is missing');
    const whos = sec.steps.map((s) => s.who).join(' | ');
    assert.ok(/Supervisor/.test(whos), 'section ' + letter + ' has no supervisor: ' + whos);
    assert.ok(!/Reporting Manager/.test(whos), 'section ' + letter + ' still says Reporting Manager: ' + whos);
  });
});

check('The PL-02 purpose says the TL, the team lead and the reporting manager are one person', async () => {
  assert.ok(pl02().purpose.includes('the approver is called the supervisor'),
    'the purpose does not name the one word used');
  assert.ok(pl02().purpose.includes('the TL, the team lead and the reporting manager are the same person'),
    'the purpose does not equate the three words');
});

check('Sections F to I keep every rule they had, only the role word changed', async () => {
  const s = words(pl02().sections.filter((x) => /^[FGHI]\./.test(x.name)));
  ['submitted and approved within the applicable timelines',
   'will not be considered for adjustment in the subsequent payroll cycle',
   'December 2026',
   'verify attendance records in HROne against actual attendance',
   'reported and corrected before payroll closure',
   'compensatory overtime',
   'manual attendance sheet',
   'Neena',
  ].forEach((bit) => assert.ok(s.includes(bit), 'Sections F to I lost: ' + bit));
});

check('Both pages show the new wording, with no raw ** and no errors', async () => {
  const { page, errors } = await open();
  await go(page, 'WF-07');
  let t = await page.innerText('main');
  assert.ok(t.includes('L2. Supervisor \u2192 Manager'), 'the L2 row is not on the page');
  assert.ok(!t.includes('TL and Manager'), 'the old L2 row is still on the page');
  assert.ok(t.includes('Email the Supervisor and Manager'), 'section D still names the Team Lead');
  assert.ok(!t.includes('**'), 'raw ** on WF-07');
  await go(page, 'PL-02');
  t = await page.innerText('main');
  assert.ok(!/Reporting Manager/.test(t), 'PL-02 still shows Reporting Manager');
  assert.ok(t.includes('the TL, the team lead and the reporting manager are the same person'),
    'the purpose line is not on the page');
  assert.ok(!t.includes('**'), 'raw ** on PL-02');
  assert.deepStrictEqual(errors, []);
});

check('Searching for salary escalation still finds WF-07, and HROne still finds both', async () => {
  const { page, errors } = await open();
  for (const [term, want] of [['salary discrepancy', 'WF-07'], ['escalation matrix', 'WF-07'],
                              ['HROne', 'WF-07'], ['payroll closure', 'PL-02']]) {
    await page.fill('#q', term);
    await page.waitForTimeout(300);
    assert.ok((await page.innerText('main')).includes(want),
      'search for "' + term + '" did not find ' + want);
  }
  assert.deepStrictEqual(errors, []);
});

check('WF-07 is at least version 1.4 and PL-02 at least 2.1, and the store stamp is not older', async () => {
  assert.ok(parseFloat(wf07().version) >= 1.4, 'WF-07 version is ' + wf07().version);
  assert.ok(parseFloat(pl02().version) >= 2.1, 'PL-02 version is ' + pl02().version);
  const M = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  const d = (x) => { const m = /^(\d{2}) (\w{3}) (\d{4})$/.exec(x || ''); return m ? new Date(+m[3], M.indexOf(m[2]), +m[1]) : null; };
  [wf07(), pl02()].forEach((x) => assert.ok(d(data().STORE_UPDATED) >= d(x.effective),
    'store updated ' + data().STORE_UPDATED + ' is older than ' + x.id + ' effective ' + x.effective));
});
