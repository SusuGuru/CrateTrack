import { expect, test, type Page } from '@playwright/test';
import { installQrCamera } from '../browser/camera';

const click = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
const dashboard = (page: Page) => page.getByRole('region', { name: 'Custody dashboard' });

async function confirm(page: Page, open: string, review: string, confirmation: string) {
  await click(page, open);
  if (review) {
    await click(page, 'Simulate all remaining scans');
    await click(page, review);
  }
  await click(page, confirmation);
  await expect(page.getByText('Step completed. Next step continues the journey.')).toBeVisible();
}

test('Chrome guided demo uses real API custody, records partial handovers, and resets to a fresh scenario', async ({ page, context }) => {
  await installQrCamera(context);
  await page.setViewportSize({ width: 390, height: 860 });
  await page.goto('/demo');
  await expect(page.getByRole('heading', { name: 'CrateTrack Demo' })).toBeVisible();
  await click(page, 'Start demonstration');
  await expect(page.getByRole('heading', { name: 'Send ten empty crates' })).toBeVisible({ timeout: 30_000 });
  await expect(dashboard(page).getByText('Warehouse · Empty')).toBeVisible();
  const crates = page.getByRole('list', { name: 'Crates in this step' });
  await expect(crates.getByRole('listitem')).toHaveCount(10);
  const labelButton = crates.getByRole('button', { name: 'QR label' }).first();
  await labelButton.click();
  const png = await page.getByRole('img', { name: /^QR label for FM-CT-/ }).getAttribute('src');
  expect(png).toMatch(/^data:image\/png;base64,/);
  await page.evaluate(value => sessionStorage.setItem('test-qr', value ?? ''), png);
  await click(page, 'Close label');
  await click(page, 'Presentation mode');
  await expect(page.getByRole('button', { name: 'QR label' })).toHaveCount(0);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await click(page, 'Create shipment');
  await click(page, 'Use camera or enter code');
  await click(page, 'Start camera');
  await page.getByLabel('QR camera preview').scrollIntoViewIfNeeded();
  await expect.poll(() => page.locator('video').evaluate(video => video.videoWidth)).toBeGreaterThan(0);
  await expect(crates.getByText('Camera scan', { exact: true })).toHaveCount(1, { timeout: 20_000 });
  await click(page, 'Stop camera');
  const second = await crates.getByRole('listitem').nth(1).locator('strong').innerText();
  await page.getByLabel('Crate code').fill(second);
  await click(page, 'Enter code');
  await expect(crates.getByText('Manual entry', { exact: true })).toHaveCount(1);
  await click(page, 'Simulate all remaining scans');
  await expect(crates.getByText('Simulated scan', { exact: true })).toHaveCount(8);
  await expect(dashboard(page).getByText('Warehouse · Empty')).toBeVisible();
  await click(page, 'Review manifest');
  await click(page, 'Confirm dispatch');
  await expect(dashboard(page).getByText('Driver · Empty in transit')).toBeVisible();
  await click(page, 'Next step');

  await confirm(page, 'Open shipment', 'Review selection', 'Confirm receipt');
  await expect(dashboard(page).getByText('Partially received')).toBeVisible();
  await expect(page.getByLabel('Shipment counts').locator('div').filter({ hasText: 'Outstanding' })).toHaveText('Outstanding2');
  await click(page, 'Previous step');
  await expect(page.getByRole('heading', { name: 'Send ten empty crates' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Confirm dispatch' })).toHaveCount(0);
  await click(page, 'Next step');
  await click(page, 'Next step');
  await confirm(page, 'Open shipment', 'Review selection', 'Confirm receipt');
  await click(page, 'Next step');
  await confirm(page, 'Open shipment', '', 'Reconcile shipment');
  await click(page, 'Next step');

  await confirm(page, 'Open Farmer A', 'Review selection', 'Confirm farmer handover');
  await click(page, 'Next step');
  await confirm(page, 'Open Farmer B', 'Review selection', 'Confirm farmer handover');
  await click(page, 'Next step');
  await confirm(page, 'Open Farmer A', 'Review selection', 'Confirm farmer return');
  await click(page, 'Next step');
  await confirm(page, 'Open Farmer B', 'Review selection', 'Confirm farmer return');
  await expect(dashboard(page).getByText('Supervisor · Filled')).toBeVisible();
  await click(page, 'Next step');

  await confirm(page, 'Create shipment', 'Review manifest', 'Confirm dispatch');
  await expect(dashboard(page).getByText('Driver · Filled in transit')).toBeVisible();
  await click(page, 'Next step');
  await confirm(page, 'Open shipment', 'Review selection', 'Confirm receipt');
  await click(page, 'Next step');
  await confirm(page, 'Open shipment', '', 'Reconcile shipment');
  await click(page, 'View final summary');
  const trails = page.locator('.demo-trail');
  await expect(trails).toHaveCount(10);
  await expect(trails.getByText(/Demo Shop Receiver · Awaiting review/)).toHaveCount(6);
  await expect(trails.getByText('Farmer A · Outstanding', { exact: true })).toHaveCount(2);
  await expect(trails.getByText('Farmer B · Outstanding', { exact: true })).toHaveCount(2);
  await trails.first().locator('summary').click();
  await expect(trails.first().getByText('Farmer returned', { exact: true })).toBeVisible();
  await expect(trails.first().getByText(/Demo Shop Receiver/)).toHaveCount(2);
  const oldCode = await trails.first().locator('summary strong').innerText();

  page.once('dialog', dialog => dialog.accept());
  await click(page, 'Reset demo');
  await expect(page.getByRole('heading', { name: 'Send ten empty crates' })).toBeVisible({ timeout: 30_000 });
  await expect(dashboard(page).getByText('Warehouse · Empty')).toBeVisible();
  await expect(page.getByText(oldCode, { exact: true })).toHaveCount(0);
  await expect(crates.getByRole('listitem')).toHaveCount(10);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Send ten empty crates' })).toBeVisible();
});
