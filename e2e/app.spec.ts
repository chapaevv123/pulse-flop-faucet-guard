import { test, expect } from '@playwright/test';

test('desktop analysis, safe export, reset, no outbound data', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', request => requests.push(request.url()));
  await page.goto('/pulse-flop-faucet-guard/');
  await page.locator('#example').selectOption('503 queue busy');
  await expect(page.locator('#result-badge')).toHaveText('REFUSED');
  await expect(page.locator('#metrics')).toContainText('EDGE_BUSY_REFUSAL');
  await page.screenshot({ path: 'e2e/desktop.png', fullPage: true });
  await page.locator('#raw').fill('{"reason":"faucet_busy","action":"retry_later","queue":"busy","secret":"<img src=x onerror=alert(1)>"}');
  await page.locator('#analyze').click();
  await expect(page.locator('#result')).not.toContainText('onerror');
  await page.locator('#clear').click();
  await expect(page.locator('#result-empty')).toBeVisible();
  expect(requests.every(url => url.startsWith('http://127.0.0.1:4173/'))).toBe(true);
});
test('mobile sequence and no overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/pulse-flop-faucet-guard/');
  await page.locator('#example').selectOption('Full sequence');
  await expect(page.locator('#observations li')).toHaveCount(3);
  await page.locator('#observations button[aria-label="Remove observation 1"]').click();
  await expect(page.locator('#observations li')).toHaveCount(2);
  await page.locator('#analyze-sequence').click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'e2e/mobile.png', fullPage: true });
});
test('file import, strict duplicates, and sanitized clipboard export', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/pulse-flop-faucet-guard/');
  await page.locator('#file').setInputFiles({ name: 'synthetic.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify([{ httpStatus: 503, rawBody: JSON.stringify({ reason: 'faucet_busy', action: 'retry_later', queue: 'busy', password: 'SYNTHETIC_SECRET' }) }])) });
  await expect(page.locator('#observations li')).toHaveCount(1);
  await page.locator('#copy-json').click();
  await expect(page.locator('#message')).toContainText('Copied');
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain('EDGE_BUSY_REFUSAL');
  expect(copied).not.toContain('SYNTHETIC_SECRET');
  await page.locator('#file').setInputFiles({ name: 'duplicate.json', mimeType: 'application/json', buffer: Buffer.from('[{"httpStatus":503,"httpStatus":200,"body":{}}]') });
  await expect(page.locator('#message')).toContainText('Invalid file');
  await expect(page.locator('#observations li')).toHaveCount(1);
});
test('malformed, escaped duplicate and oversized response remain safe', async ({ page }) => {
  await page.goto('/pulse-flop-faucet-guard/');
  await page.locator('#raw').fill('{oops');
  await page.locator('#analyze').click();
  await expect(page.locator('#metrics')).toContainText('MALFORMED_JSON');
  await page.locator('#raw').fill('{"reason":"faucet_busy","queue":"busy","q\\u0075eue":"other"}');
  await page.locator('#analyze').click();
  await expect(page.locator('#metrics')).toContainText('DUPLICATE_JSON_KEY');
  await page.locator('#raw').fill('🙂'.repeat(20_000));
  await page.locator('#analyze').click();
  await expect(page.locator('#message')).toContainText('exceeds 64 KB');
});
test('all synthetic examples use the core, keyboard file choice and download work', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/pulse-flop-faucet-guard/');
  const expected: [string, string][] = [
    ['503 queue busy', 'EDGE_BUSY_REFUSAL'], ['503 queue missing', 'BUSY_QUEUE_NOT_RECORDED'],
    ['429 rate limited', 'RATE_LIMITED'], ['202 pending', 'PENDING_RECEIPT'],
    ['200 transfer reported', 'TRANSFER_REPORTED'], ['Lost response then busy', 'EDGE_BUSY_REFUSAL'],
    ['Contradictory response', 'BUSY_FIELDS_CONTRADICTORY'], ['Full sequence', 'TRANSFER_REPORTED']
  ];
  for (const [name, code] of expected) {
    await page.locator('#example').selectOption(name);
    await expect(page.locator('#metrics')).toContainText(code);
  }
  await expect(page.locator('#metrics')).toContainText('NOT_VERIFIED');
  await page.locator('#copy-md').click();
  const markdown = await page.evaluate(() => navigator.clipboard.readText());
  expect(markdown).toContain('FLOP Testnet faucet diagnostic report');
  expect(markdown).not.toContain('0x');
  const downloadPromise = page.waitForEvent('download');
  await page.locator('#download').click();
  expect((await downloadPromise).suggestedFilename()).toBe('pulse-flop-diagnostic.md');
  const chooserPromise = page.waitForEvent('filechooser');
  await page.locator('#drop').focus();
  await page.keyboard.press('Enter');
  const chooser = await chooserPromise;
  await chooser.setFiles({ name: 'keyboard.json', mimeType: 'application/json', buffer: Buffer.from('[{"httpStatus":429,"body":{}}]') });
  await expect(page.locator('#observations li')).toHaveCount(1);
  await page.evaluate(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(['[{"httpStatus":503,"body":{"reason":"faucet_busy"}}]'], 'drop.json', { type: 'application/json' }));
    document.getElementById('drop')!.dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer: transfer }));
  });
  await expect(page.locator('#metrics')).toContainText('BUSY_QUEUE_NOT_RECORDED');
});
