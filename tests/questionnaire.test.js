const { check, data, open, go, assert } = require('./lib');
const fs = require('fs'); const os = require('os'); const path = require('path');

const quest = () => data().SOPS.find((d) => d.id === 'WF-01').sections.find((s) => s.type === 'quest');

check('WF-01 shows the Mental Health client questionnaire with every question numbered in one run', async () => {
  const { page, errors } = await open();
  await go(page, 'WF-01');
  const q = quest();
  const total = q.groups.reduce((n, g) => n + g.qs.length, 0);
  assert.strictEqual(await page.locator('.quest .qlist li').count(), total);
  assert.strictEqual(await page.locator('.quest .qgrp').count(), q.groups.length + 1);
  const starts = await page.locator('.quest .qlist').evaluateAll((els) => els.map((e) => +e.getAttribute('start')));
  let n = 1; q.groups.forEach((g, i) => { assert.strictEqual(starts[i], n); n += g.qs.length; });
  assert.ok(!(await page.innerText('.quest')).includes('**'), 'raw ** shown');
  assert.deepStrictEqual(errors, []);
});

check('The questionnaire "Download .docx" button saves a Word file that holds every question', async () => {
  const { page, context, errors } = await open();
  await go(page, 'WF-01');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-qdoc]')]);
  const file = path.join(os.tmpdir(), 'store-room-quest-' + Date.now() + '.docx');
  await dl.saveAs(file);
  const buf = fs.readFileSync(file); fs.unlinkSync(file);
  assert.strictEqual(buf.slice(0, 2).toString(), 'PK', 'not a zip/docx file');
  const text = buf.toString('utf8');
  const strip = (s) => s.replace(/\*\*/g, '').replace(/&/g, '&amp;');
  quest().groups.forEach((g) => g.qs.forEach((q) => {
    const first = strip(q).split(/\[|’/)[0].slice(0, 40);
    assert.ok(text.includes(first), 'missing in file: ' + first);
  }));
  assert.strictEqual(await page.locator('[data-qdoc]').innerText().then((s) => s.toLowerCase()), 'downloaded');
  assert.deepStrictEqual(errors, []);
});

check('Search finds questionnaire text (a question, a group heading, a required document, the closing line)', async () => {
  const { page } = await open();
  for (const q of ['PaySpan', 'Scope of services', 'Provider fee schedules', 'smooth transition', 'Documents required for onboarding']) {
    await page.fill('#q', q); await page.waitForTimeout(120);
    const ids = await page.locator('.rcard .rid').allInnerTexts();
    assert.ok(ids.some((t) => t.includes('WF-01')), 'not found: ' + q);
  }
});

check('Printing the workflow category includes the questionnaire with no raw ** markers', async () => {
  const { page } = await open();
  await go(page, 'cat:workflow');
  const txt = await page.locator('.printstack').evaluate((e) => e.textContent);
  assert.ok(txt.includes('Do you use any payment aggregator platforms'));
  assert.ok(txt.includes('Could you please share the following documents'));
  assert.ok(!txt.includes('**'));
});
