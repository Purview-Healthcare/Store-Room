const { check, data, open, go, assert, URL } = require('./lib');

check('Every document and category has its own address, and opening that address shows it', async () => {
  const { page, errors } = await open();
  for (const t of ['PL-03', 'WF-01', 'cat:policy', 'cat:apps']) {
    await go(page, t);
    assert.ok(page.url().endsWith('#' + t), 'address is ' + page.url());
    const p2 = await page.context().newPage();
    await p2.goto(page.url()); await p2.waitForTimeout(200);
    const v = await p2.evaluate(() => (state.view === 'doc' ? state.id : state.view === 'cat' ? 'cat:' + state.id : state.view));
    assert.strictEqual(v, t);
    await p2.close();
  }
  await go(page, 'home');
  assert.ok(!page.url().includes('#'), 'home keeps a clean address');
  assert.deepStrictEqual(errors, []);
});

check('Back and Forward move through the screens visited, in order', async () => {
  const { page } = await open();
  await go(page, 'cat:workflow'); await go(page, 'WF-04'); await go(page, 'PL-08');
  const where = () => page.evaluate(() => state.view + ':' + state.id);
  await page.goBack(); await page.waitForTimeout(150); assert.strictEqual(await where(), 'doc:WF-04');
  await page.goBack(); await page.waitForTimeout(150); assert.strictEqual(await where(), 'cat:workflow');
  await page.goBack(); await page.waitForTimeout(150); assert.strictEqual(await where(), 'home:null');
  await page.goForward(); await page.waitForTimeout(150); assert.strictEqual(await where(), 'cat:workflow');
});

check('An address for a document that does not exist opens the home page without errors', async () => {
  const { page, errors } = await open();
  for (const bad of ['#PL-99', '#cat:nothing', '#%E0%A4%A', '#<script>']) {
    await page.goto(URL + bad); await page.waitForTimeout(150);
    assert.strictEqual(await page.evaluate(() => state.view), 'home', bad);
  }
  assert.deepStrictEqual(errors, []);
});

check('Opening a document from search results clears the search box and the highlights', async () => {
  const { page } = await open();
  await page.fill('#q', 'bereavement'); await page.waitForTimeout(150);
  await page.locator('.rcard').first().click(); await page.waitForTimeout(150);
  assert.strictEqual(await page.inputValue('#q'), '');
  assert.strictEqual(await page.locator('#main mark').count(), 0);
  assert.strictEqual(await page.evaluate(() => state.view), 'doc');
});

check('Visitors do not see Edit on application cards; admins (address ends ?admin=1) do', async () => {
  const visitor = await open({ admin: false });
  await go(visitor.page, 'cat:apps');
  assert.strictEqual(await visitor.page.locator('.editbtn').count(), 0);
  assert.strictEqual(await visitor.page.locator('.appnote').count(), 0);
  assert.strictEqual(await visitor.page.locator('.appcard').count(), data().APPS.length);
  const admin = await open();
  await go(admin.page, 'cat:apps');
  assert.strictEqual(await admin.page.locator('.editbtn').count(), data().APPS.length);
  assert.ok(admin.page.url().includes('?admin=1'), 'admin mode survives moving between screens');
});

check('Purview Gurukul is shown as Live with its link', async () => {
  const { page } = await open({ admin: false });
  await go(page, 'cat:apps');
  const card = page.locator('.appcard', { hasText: 'Purview Gurukul' });
  assert.strictEqual((await card.locator('.stpill').textContent()).trim().toLowerCase(), 'live');
  assert.strictEqual(await card.locator('.applink').getAttribute('href'), 'https://purview-healthcare.github.io/Purview-Gurukul/');
});
