import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const password = process.env.CRATETRACK_DEMO_PASSWORD || readFileSync('.local/demo-access.txt', 'utf8').trim();
const suffix = Date.now().toString(36).toUpperCase();

async function login(page: Page) {
  await page.goto('/');
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Operations overview' })).toBeVisible();
}

test('Chrome: mobile layout, real generated QR decoded from a synthetic camera stream, and offline queue', async ({ page, context }) => {
  await context.addInitScript(() => {
    const media = navigator.mediaDevices;
    if (!media) return;
    media.getUserMedia = async () => {
      const source = sessionStorage.getItem('test-qr');
      if (!source) throw new Error('Missing QR fixture');
      const image = new Image();
      image.src = source;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = 640; canvas.height = 480;
      const drawing = canvas.getContext('2d')!;
      function frame() {
        drawing.fillStyle = '#fff';
        drawing.fillRect(0, 0, 640, 480);
        drawing.imageSmoothingEnabled = false;
        drawing.drawImage(image, 160, 80, 320, 320);
      }
      frame();
      const stream = canvas.captureStream(10);
      const timer = window.setInterval(() => {
        if (stream.getTracks().every(track => track.readyState === 'ended')) clearInterval(timer);
        else frame();
      }, 100);
      return stream;
    };
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  for (const width of [320, 360, 390, 430, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await page.getByRole('navigation', { name: 'Workspace', exact: true }).getByRole('button', { name: 'Inventory' }).click();
  await page.getByRole('button', { name: 'Register crate', exact: true }).click();
  const code = 'BROWSER-' + suffix;
  await page.getByLabel('Crate code').fill(code);
  await page.getByRole('dialog').getByRole('button', { name: 'Register crate', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: code })).toBeVisible();
  await page.getByRole('button', { name: 'Generate print label' }).click();
  const src = await page.getByRole('img', { name: 'QR label for ' + code }).getAttribute('src');
  expect(src).toMatch(/^data:image\/png;base64,/);
  await page.evaluate(value => sessionStorage.setItem('test-qr', value ?? ''), src);
  await page.getByRole('button', { name: 'Close' }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('navigation', { name: 'Mobile workspace' }).getByRole('button', { name: 'Scan', exact: true }).click();
  await page.getByRole('button', { name: 'Start camera' }).click();
  await expect(page.getByText('Observation recorded. Custody unchanged.', { exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(code, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Stop camera' }).click();

  await page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state);
  await context.setOffline(true);
  await page.getByLabel('Crate code').fill(code);
  await page.getByRole('button', { name: 'Enter code' }).click();
  await expect(page.getByText('Locally captured · pending synchronization.')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Operations overview' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Mobile workspace' }).getByRole('button', { name: 'Activity' }).click();
  await expect(page.getByText('Pending synchronization', { exact: true })).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText('Pending synchronization', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Accepted', { exact: true }).first()).toBeVisible();
});

test('Chrome: manual manifest and partial receipt through the UI', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await login(page);
  const nav = page.getByRole('navigation', { name: 'Workspace', exact: true });
  const codes = ['UI-A-' + suffix, 'UI-B-' + suffix];
  await nav.getByRole('button', { name: 'Inventory' }).click();
  for (const code of codes) {
    await page.getByRole('button', { name: 'Register crate', exact: true }).click();
    await page.getByLabel('Crate code').fill(code);
    await page.getByRole('dialog').getByRole('button', { name: 'Register crate', exact: true }).click();
    await expect(page.getByRole('dialog').getByRole('heading', { name: code })).toBeVisible();
    await page.getByRole('button', { name: 'Close' }).click();
  }
  const ref = 'UI-SH-' + suffix;
  await nav.getByRole('button', { name: 'Shipments', exact: true }).click();
  await page.getByRole('button', { name: 'New shipment' }).click();
  await page.getByLabel('Shipment reference').fill(ref);
  await page.getByLabel('Destination').selectOption({ label: 'Willow Farm' });
  await page.getByRole('button', { name: 'Save shipment draft' }).click();
  await page.getByRole('button', { name: 'Scan manifest' }).click();
  for (const code of codes) {
    await page.getByLabel('Crate code').fill(code);
    await page.getByRole('button', { name: 'Enter code' }).click();
    await expect(page.getByText(code + ' added for review. Custody unchanged.')).toBeVisible();
  }
  await page.getByRole('button', { name: 'Review selection' }).click();
  await page.getByRole('button', { name: 'Save manifest' }).click();
  await page.getByRole('button', { name: 'Verify and confirm dispatch' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm dispatch', exact: true }).click();
  await page.getByRole('button', { name: 'Scan receipt' }).click();
  await page.getByLabel('Crate code').fill(codes[0]);
  await page.getByRole('button', { name: 'Enter code' }).click();
  await expect(page.getByText(codes[0] + ' added for review. Custody unchanged.')).toBeVisible();
  await page.getByRole('button', { name: 'Review selection' }).click();
  await page.getByRole('button', { name: 'Confirm receipt', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm receipt', exact: true }).click();
  await expect(page.getByRole('dialog').getByText('1 outstanding', { exact: true })).toBeVisible();
  await expect(page.getByRole('dialog').getByText('Partially received', { exact: true })).toBeVisible();
});
