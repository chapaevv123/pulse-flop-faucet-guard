import { test, expect, type Page } from '@playwright/test';

const busy = { reason: 'faucet_busy', action: 'retry_later', queue: 'busy' };
function file(rows: unknown[], name = 'observations.json') {
  return { name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(rows)) };
}
async function open(page: Page) { await page.goto('/pulse-flop-faucet-guard/'); }

test('editing preserves lowercase and conflicting Retry-After headers conservatively', async ({ page }) => {
  await open(page);
  await page.locator('#file').setInputFiles(file([{ httpStatus: 503, body: busy, headers: { 'retry-after': '3600' } }]));
  await page.getByRole('button', { name: 'Edit observation 1' }).click();
  await page.getByRole('button', { name: 'Save edit' }).click();
  await page.locator('#analyze-sequence').click();
  await expect(page.locator('#metrics')).toContainText('3600 s minimum');
  await page.locator('#file').setInputFiles(file([{ httpStatus: 503, body: busy, headers: { 'retry-after': '3600', 'Retry-After': '22' } }]));
  await page.getByRole('button', { name: 'Edit observation 1' }).click();
  await page.getByRole('button', { name: 'Save edit' }).click();
  await page.locator('#analyze-sequence').click();
  await expect(page.locator('#metrics')).toContainText('3600 s minimum');
  await page.locator('#file').setInputFiles(file([{ httpStatus: 503, body: busy, headers: { 'retry-after': '3600', 'Retry-After': 'bad' } }]));
  await page.getByRole('button', { name: 'Edit observation 1' }).click();
  await page.getByRole('button', { name: 'Save edit' }).click();
  await page.locator('#analyze-sequence').click();
  await expect(page.locator('#metrics')).toContainText('Unknown / none');
});

test('edit retains position and unsupported fields; cancel leaves sequence untouched', async ({ page }) => {
  await open(page);
  await page.locator('#file').setInputFiles(file([
    { httpStatus: 429, body: {}, extra: { synthetic: true } },
    { httpStatus: 503, body: busy, headers: { 'Retry-After': '30' } },
    { httpStatus: 202, body: { status: 'pending', success: false, receipt: `0x${'a'.repeat(32)}` } }
  ]));
  await page.getByRole('button', { name: 'Edit observation 1' }).click();
  await expect(page.locator('#observations li')).toHaveCount(3);
  await page.getByRole('button', { name: 'Cancel edit' }).click();
  await expect(page.locator('#observations li').first()).toContainText('HTTP 429');
  await page.getByRole('button', { name: 'Edit observation 2' }).click();
  await page.getByRole('button', { name: 'Save edit' }).click();
  await expect(page.locator('#observations li').nth(1)).toContainText('HTTP 503');
  await page.locator('#analyze-sequence').click();
  await expect(page.locator('#result-rows').locator('p').nth(1)).toContainText('EDGE_BUSY_REFUSAL');
});

test('changing a sequence invalidates old result and all export controls', async ({ page }) => {
  await open(page);
  await page.locator('#example').selectOption('Full sequence');
  await page.locator('#remove-all').click();
  await expect(page.locator('#result')).toBeHidden();
  await expect(page.locator('#copy-json')).toBeDisabled();
  await expect(page.locator('#copy-md')).toBeDisabled();
  await expect(page.locator('#download')).toBeDisabled();
});

test('reset and failed analysis clear result DOM and badge', async ({ page }) => {
  await open(page);
  await page.locator('#example').selectOption('Full sequence');
  await page.locator('#clear').click();
  await expect(page.locator('#metrics')).toBeEmpty();
  await expect(page.locator('#result-rows')).toBeEmpty();
  await expect(page.locator('#summary')).toBeEmpty();
  await expect(page.locator('#result-badge')).toHaveText('Waiting for input');
  await expect(page.locator('#result-badge')).not.toHaveAttribute('data-stage');
  await page.locator('#file').setInputFiles(file([{ httpStatus: 500, body: {} }]));
  await page.getByRole('button', { name: 'Edit observation 1' }).click();
  await expect(page.locator('#http-status')).toHaveValue('500');
  await page.locator('#clear').click();
  await expect(page.locator('#http-status option[data-imported]')).toHaveCount(0);
  await page.locator('#file').setInputFiles(file([
    { httpStatus: 200, body: { success: true, status: 'finalized', txHash: `0x${'b'.repeat(64)}`, amount: 10 } },
    { httpStatus: 503, body: busy }
  ]));
  await expect(page.locator('#message')).toContainText('Contradictory sequence');
  await expect(page.locator('#metrics')).toBeEmpty();
  await expect(page.locator('#result-rows')).toBeEmpty();
  await expect(page.locator('#summary')).toBeEmpty();
  await expect(page.locator('#result-badge')).toHaveText('Waiting for input');
});

test('reset cancels pending file read and newest load wins', async ({ page }) => {
  await page.addInitScript(() => {
    const original = File.prototype.text;
    (window as any).__resolve = {};
    File.prototype.text = function () {
      if (!this.name.startsWith('delayed-')) return original.call(this);
      return new Promise<string>(resolve => { (window as any).__resolve[this.name] = resolve; });
    };
  });
  await open(page);
  await page.locator('#file').setInputFiles(file([{ httpStatus: 429, body: {} }], 'delayed-old.json'));
  await page.locator('#clear').click();
  await page.evaluate(() => (window as any).__resolve['delayed-old.json']('[{"httpStatus":429,"body":{}}]'));
  await expect(page.locator('#observations li')).toHaveCount(0);
  await page.locator('#file').setInputFiles(file([{ httpStatus: 429, body: {} }], 'delayed-a.json'));
  await page.locator('#file').setInputFiles(file([{ httpStatus: 503, body: busy }], 'delayed-b.json'));
  await page.evaluate(() => (window as any).__resolve['delayed-b.json']('[{"httpStatus":503,"body":{"reason":"faucet_busy","action":"retry_later","queue":"busy"}}]'));
  await expect(page.locator('#observations li').first()).toContainText('HTTP 503');
  await page.evaluate(() => (window as any).__resolve['delayed-a.json']('[{"httpStatus":429,"body":{}}]'));
  await expect(page.locator('#observations li').first()).toContainText('HTTP 503');
});

test('forbidden imported sequence keeps error, not Loaded success', async ({ page }) => {
  await open(page);
  await page.locator('#file').setInputFiles(file([
    { httpStatus: 200, body: { success: true, status: 'finalized', txHash: `0x${'b'.repeat(64)}`, amount: 10 } },
    { httpStatus: 503, body: busy }
  ]));
  await expect(page.locator('#message')).toContainText('Contradictory sequence');
  await expect(page.locator('#message')).not.toContainText('Loaded');
  await expect(page.locator('#copy-json')).toBeDisabled();
});

test('no request follows static resource loading during analysis and export', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page);
  await page.waitForLoadState('networkidle');
  const later: string[] = [];
  page.on('request', request => later.push(request.url()));
  await page.locator('#example').selectOption('Full sequence');
  await page.locator('#copy-json').click();
  await page.locator('#copy-md').click();
  const download = page.waitForEvent('download');
  await page.locator('#download').click();
  await download;
  await page.locator('#clear').click();
  expect(later).toEqual([]);
});

test('untrusted observation labels stay allowlisted and HTTP 502 is classified', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page);
  await page.locator('#file').setInputFiles(file([{
    route: 'SYNTHETIC_SECRET_ROUTE', httpStatus: 'SYNTHETIC_SECRET_STATUS',
    body: { reason: 'faucet_busy' }, extra: 'SYNTHETIC_SECRET_FIELD'
  }]));
  await expect(page.locator('#observations li')).toContainText('invalid route');
  await expect(page.locator('#observations li')).toContainText('invalid HTTP status');
  await expect(page.locator('#observations li')).not.toContainText('SYNTHETIC_SECRET');
  await page.locator('#copy-json').click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).not.toContain('SYNTHETIC_SECRET');
  await page.locator('#clear').click();
  await page.locator('#http-status').selectOption('502');
  await page.locator('#raw').fill('{"reason":"transfer_failed"}');
  await page.locator('#analyze').click();
  await expect(page.locator('#metrics')).toContainText('TRANSFER_FAILED_REPORTED');
  await expect(page.locator('#metrics')).toContainText('NOT_VERIFIED');
});
