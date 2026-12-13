/* Attack probes: text that tries to run code must never run, wherever it enters
   the page. All payloads here are made up. Nothing real is used. */
const { check, open, go, assert } = require('./lib');

const KEY = 'purview_store_room_apps';
const PAYLOADS = [
  '<img src=x onerror=window.__pwn=1>',
  '"><script>window.__pwn=1</script>',
  'javascript:window.__pwn=1',
  '<svg/onload=window.__pwn=1>',
  "';window.__pwn=1;//",
  '<iframe src="javascript:window.__pwn=1"></iframe>',
  '<a href="javascript:window.__pwn=1">x</a>',
  '</textarea><img src=x onerror=window.__pwn=1>',
];
const TRAVERSAL = ['../../../../etc/passwd', '%2e%2e%2f%2e%2e%2f', "' OR '1'='1", '1; DROP TABLE users--'];

/* What the page looks like after an attack: nothing ran, nothing was injected. */
async function clean(page, what) {
  const state = await page.evaluate(() => ({
    pwn: !!window.__pwn,
    scripts: document.querySelectorAll('main script, main iframe, main object, main embed').length,
    foreignImgs: [...document.querySelectorAll('main img')].filter((i) => !(i.src || '').startsWith('data:')).length,
    jsLinks: [...document.querySelectorAll('main a[href]')].filter((a) => /^javascript:/i.test(a.getAttribute('href') || '')).length,
    handlers: [...document.querySelectorAll('main *')].filter((e) => [...e.attributes].some((a) => /^on/i.test(a.name))).length,
  }));
  assert.deepStrictEqual(state, { pwn: false, scripts: 0, foreignImgs: 0, jsLinks: 0, handlers: 0 }, what);
}

check('Code typed into the address bar never runs and never adds a tag to the page', async () => {
  const { page, errors } = await open();
  for (const pay of PAYLOADS.concat(TRAVERSAL)) {
    await page.goto(require('./lib').URL + '#' + encodeURIComponent(pay));
    await page.waitForTimeout(150);
    await clean(page, 'address: ' + pay);
  }
  assert.deepStrictEqual(errors, []);
});

check('Code typed into the search box never runs and never adds a tag to the page', async () => {
  const { page, errors } = await open();
  for (const pay of PAYLOADS.concat(TRAVERSAL)) {
    await page.fill('#q', pay);
    await page.waitForTimeout(220);
    await clean(page, 'search: ' + pay);
  }
  assert.deepStrictEqual(errors, []);
});

check('Code hidden in saved browser data never runs, in any application field', async () => {
  for (const field of ['name', 'desc', 'tag', 'audience', 'link', 'status', 'key']) {
    const { page, errors } = await open({ storage: { [KEY]: JSON.stringify({ drishti: { [field]: PAYLOADS[0] } }) } });
    await go(page, 'cat:apps');
    await page.waitForTimeout(150);
    await clean(page, 'stored field: ' + field);
    assert.deepStrictEqual(errors, [], 'stored field: ' + field);
  }
});

check('Saved browser data cannot poison every object in the page (prototype pollution)', async () => {
  const { page, errors } = await open({
    storage: { [KEY]: '{"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"alsoPolluted":"yes"}}}' },
  });
  await go(page, 'cat:apps');
  await page.waitForTimeout(150);
  const polluted = await page.evaluate(() => ({}).polluted || ({}).alsoPolluted || null);
  assert.strictEqual(polluted, null, 'the page let saved data change every object');
  assert.deepStrictEqual(errors, []);
});

check('The page asks search engines not to index it', async () => {
  const { page } = await open();
  const robots = await page.getAttribute('meta[name="robots"]', 'content');
  assert.ok(/noindex/i.test(robots || ''), 'no noindex instruction: ' + robots);
});

check('Every link that opens another site is marked safe (noopener)', async () => {
  const { page } = await open();
  await go(page, 'cat:apps');
  const unsafe = await page.evaluate(() => [...document.querySelectorAll('a[target="_blank"]')]
    .filter((a) => !/noopener/i.test(a.getAttribute('rel') || '')).map((a) => a.href));
  assert.deepStrictEqual(unsafe, [], 'links that open a new tab without noopener');
});
