/* Finishing the role-name pass, 28 Dec 2026.
   At Purview the TL, the team lead and the reporting manager are all the supervisor.
   WF-04 keeps its own word on purpose: there "TL" names a rung of the conflict ladder
   ("two team leads", "a TL and above"), so renaming it would rename the routes. */
const { check, data, open, go, assert } = require('./lib');

const doc = (id) => data().SOPS.find((d) => d.id === id);
const whos = (id) => doc(id).sections.flatMap((s) => (s.steps || []).map((x) => x.who)).filter(Boolean);
const text = (id) => JSON.stringify(doc(id));
/* Two documents keep their own word on purpose, so the allowlist is explicit:
   WF-04, where "TL" names a rung of the conflict ladder, and WF-06, which never says
   "Supervisor" at all, so there is nothing for "Team Lead" to contradict. */
const KEEPS_OWN_WORD = ['WF-04', 'WF-06'];

check('No document outside WF-04 gives a step to a "Team Lead"', async () => {
  data().SOPS.filter((d) => !KEEPS_OWN_WORD.includes(d.id)).forEach((d) => {
    whos(d.id).forEach((w) => {
      if (/Supervisor \(TL\)/.test(w)) return; // PL-02's deliberate "same person" label
      assert.ok(!/Team Lead|\bTL\b/.test(w), d.id + ' has a step owned by ' + w);
    });
  });
});

check('Nothing in the store room routes work to a "Reporting Manager"', async () => {
  data().SOPS.forEach((d) => {
    whos(d.id).forEach((w) => assert.ok(!/[Rr]eporting [Mm]anager/.test(w),
      d.id + ' has a step owned by ' + w));
    const inSections = JSON.stringify(d.sections).match(/[Rr]eporting [Mm]anagers?/g) || [];
    assert.deepStrictEqual(inSections, [], d.id + ' sections still say reporting manager');
  });
});

check('The only "reporting manager" left is the line in PL-02 explaining it means the supervisor', async () => {
  /* data() builds the documents in a separate VM context, so arrays derived from
     data().SOPS are not deepStrictEqual to plain literals even when identical.
     Compare as a string instead. */
  const perDoc = data().SOPS
    .map((d) => d.id + ':' + (JSON.stringify(d).match(/[Rr]eporting [Mm]anagers?/g) || []).length)
    .filter((x) => !x.endsWith(':0'))
    .join(', ');
  assert.strictEqual(perDoc, 'PL-02:1', 'reporting manager appears as: ' + perDoc);
  assert.ok(doc('PL-02').purpose.includes('the reporting manager are the same person'),
    'the one mention is not the explaining line');
});

check('WF-01 names the supervisor once in the kickoff list, not twice under two words', async () => {
  const s = text('WF-01');
  assert.ok(!/Team Lead|\bTL\b/.test(s), 'WF-01 still says Team Lead');
  assert.ok(s.includes('the supervisor and the billers'), 'the kickoff list does not read correctly');
  assert.strictEqual(doc('WF-01').applies, 'Managers, Supervisors, Onboarding team',
    'WF-01 applies reads: ' + doc('WF-01').applies);
});

check('WF-01 weekly review has one owner, and no second reviewer was invented', async () => {
  const step = doc('WF-01').sections.flatMap((s) => s.steps || []).find((x) => x.t === 'Internal weekly review');
  assert.strictEqual(step.who, 'Supervisor', 'the weekly review is owned by: ' + step.who);
});

check('WF-04 keeps its own ladder: the routes are still named by position', async () => {
  const names = doc('WF-04').sections.map((s) => s.name).join(' | ');
  ['Conflict between two team leads', 'Conflict between a TL and above', 'Conflict between peers']
    .forEach((n) => assert.ok(names.includes(n), 'WF-04 lost the route: ' + n));
});

check('WF-04 says once that its TL is the same person as the Supervisor', async () => {
  const routeCheck = doc('WF-04').sections.find((s) => s.name.includes('route check'));
  assert.ok(routeCheck, 'the route check section is missing');
  assert.ok(routeCheck.note.includes('TL means the same person that the rest of the store room calls the Supervisor'),
    'the route check does not map TL to Supervisor');
  assert.ok(routeCheck.note.includes('Nearest common leader'), 'the route check lost its own explanation');
  assert.ok(!doc('WF-04').applies.includes('Team Leads'),
    'WF-04 still lists the same person twice: ' + doc('WF-04').applies);
});

check('WF-03 gives the pre-separation conversation to the supervisor who owns the step', async () => {
  const s = text('WF-03');
  assert.ok(s.includes('the supervisor sits with the employee'), 'the conversation is not the supervisor\u2019s');
  assert.ok(s.includes('The supervisor explains the reason and the referral first'), 'the note was not updated');
  const step = doc('WF-03').sections.flatMap((x) => x.steps || []).find((x) => /sits with the employee/.test(x.d || ''));
  assert.ok(/Supervisor/.test(step.who), 'the step owner is ' + step.who + ', which no longer matches its text');
});

check('WF-05 pairs the supervisor with the VP, using one word for one person', async () => {
  const pairs = whos('WF-05').filter((w) => /VP/.test(w));
  pairs.forEach((w) => assert.ok(!/Reporting Manager/.test(w), 'WF-05 still says: ' + w));
  assert.ok(text('WF-05').includes('before the supervisor and the VP'), 'the WF-05 body was not updated');
  assert.ok(whos('WF-05').includes('Supervisor + VP'), 'WF-05 has no Supervisor + VP step');
});

check('PL-08 calls the body Senior Management everywhere, including the week 1 decision', async () => {
  const s = text('PL-08');
  assert.ok(!/Higher Management/.test(s), 'PL-08 still says Higher Management');
  const wk1 = doc('PL-08').sections.flatMap((x) => x.steps || []).find((x) => /end of week 1/.test(x.t));
  assert.ok(/Senior Management/.test(wk1.d), 'the week 1 step does not name Senior Management: ' + wk1.d);
});

check('PL-02 keeps Higher Management (Sasha) as its leave approver, and PL-03 still names Sasha', async () => {
  assert.ok(text('PL-02').includes('Higher Management (Sasha)'),
    'PL-02 lost its Higher Management (Sasha) approver');
  assert.ok(text('PL-03').includes('Sasha'), 'PL-03 lost its Sasha approver');
});

check('Every changed document still reads cleanly on screen, with no raw ** and no errors', async () => {
  const { page, errors } = await open();
  for (const id of ['WF-01', 'WF-03', 'WF-04', 'WF-05', 'PL-08']) {
    await go(page, id);
    const t = await page.innerText('main');
    assert.ok(!t.includes('**'), 'raw ** on ' + id);
    assert.ok(t.length > 400, id + ' rendered almost nothing');
  }
  assert.deepStrictEqual(errors, []);
});

check('The five changed documents carry their new version and date', async () => {
  const want = { 'WF-01': 1.5, 'WF-03': 1.9, 'WF-04': 1.6, 'WF-05': 2.2, 'PL-08': 1.1 };
  const M = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  const asDate = (x) => { const m = /^(\d{2}) (\w{3}) (\d{4})$/.exec(x || ''); return m ? new Date(+m[3], M.indexOf(m[2]), +m[1]) : null; };
  Object.entries(want).forEach(([id, v]) => {
    assert.ok(parseFloat(doc(id).version) >= v, id + ' version is ' + doc(id).version);
    assert.ok(asDate(data().STORE_UPDATED) >= asDate(doc(id).effective),
      'store updated ' + data().STORE_UPDATED + ' is older than ' + id + ' effective ' + doc(id).effective);
  });
});

check('WF-02 uses one word for the person who owns onboarding and training', async () => {
  const s = text('WF-02');
  assert.ok(!/[Tt]eam [Ll]ead|\bTL\b/.test(s), 'WF-02 still says Team Lead');
  assert.ok(s.includes('The supervisor is not available that day'), 'the backup chain was not updated');
  assert.ok(s.includes('When the supervisor is back, the backup hands over'), 'the handback line was not updated');
  const backup = doc('WF-02').sections.flatMap((x) => (x.rows || []))
    .find((r) => Array.isArray(r) && r[0] === 'Process owner');
  assert.strictEqual(backup[1], 'Supervisor', 'the backup chain owner is ' + backup[1]);
});

check('WF-06 is left alone on purpose, because it never says Supervisor', async () => {
  const s = text('WF-06');
  assert.ok(!/[Ss]upervisor/.test(s),
    'WF-06 now mixes both words, so it should be converted like the others');
});

check('WF-09 no longer lists the same person twice in who it applies to', async () => {
  assert.strictEqual(doc('WF-09').applies, 'QA team, Supervisors',
    'WF-09 applies reads: ' + doc('WF-09').applies);
});

check('The PL-05 appraisal ladder keeps every rung, using the document\u2019s own word', async () => {
  const tbl = doc('PL-05').sections.flatMap((s) => (s.steps || []))
    .flatMap((s) => s.tables || [])
    .find((t) => t.title === 'Who conducts the appraisal one-on-one');
  assert.ok(tbl, 'the appraisal ladder table is missing');
  const rows = tbl.rows.map((r) => r.join(' -> '));
  assert.deepStrictEqual(rows.join(' | '),
    'Users -> Their **Supervisor** | Supervisors -> Their **Manager** | Managers -> The **VP. Sasha**',
    'the ladder reads: ' + rows.join(' | '));
});

check('Only the documents that keep their own word still say Team Lead', async () => {
  const using = data().SOPS
    .map((d) => d.id + ':' + (JSON.stringify(d).match(/[Tt]eam [Ll]eads?/g) || []).length)
    .filter((x) => !x.endsWith(':0'))
    .join(', ');
  /* WF-04 and WF-06 keep their own word on purpose. WF-07 and PL-02 each carry one
     sentence that exists to say the words mean the same person. */
  assert.strictEqual(using, 'WF-04:34, WF-06:3, WF-07:1, PL-02:1',
    'Team Lead now appears as: ' + using);
});

check('A section note counts towards the read time, because the reader reads it', async () => {
  /* readMins used to count step notes but skip section-level notes, so documents with
     long section notes understated how long they take to read. */
  const wf04 = doc('WF-04');
  const noteWords = wf04.sections
    .filter((s) => typeof s.note === 'string')
    .reduce((n, s) => n + s.note.split(/\s+/).length, 0);
  assert.ok(noteWords > 100, 'WF-04 no longer has section notes to count: ' + noteWords);

  const { page, errors } = await open();
  const shown = await page.evaluate(() => readMins(SOPS.find((d) => d.id === 'WF-04')));
  const without = await page.evaluate((skip) => {
    const d = SOPS.find((x) => x.id === 'WF-04');
    const copy = JSON.parse(JSON.stringify(d));
    copy.sections.forEach((s) => { if (typeof s.note === 'string') delete s.note; });
    return readMins(copy) + ':' + skip;
  }, 0);
  assert.ok(shown > parseInt(without, 10),
    'dropping the section notes does not change the read time, so they are still not counted');
  assert.deepStrictEqual(errors, []);
});
