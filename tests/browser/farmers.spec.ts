import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import type { Shipment } from '../../apps/web/app/data';
import { installQrCamera } from './camera';

const password = process.env.CRATETRACK_DEMO_PASSWORD || readFileSync('.local/demo-access.txt', 'utf8').trim();
const origin = process.env.CRATETRACK_ORIGIN || 'http://localhost:3000';
const run = Date.now().toString(36).toUpperCase();

async function client(request: APIRequestContext, email: string) {
  const signIn = await request.post('/api/v1/auth/login', { data: { email, password }, headers: { origin } });
  expect(signIn.ok()).toBeTruthy();
  const actor = await (await request.get('/api/v1/auth/session')).json();
  return async (path: string, data?: unknown, method = data === undefined ? 'GET' : 'POST') => {
    const result = await request.fetch('/api/v1' + path, { method, data, headers: {
      origin, 'x-csrf-token': actor.csrf, 'idempotency-key': randomUUID(),
    } });
    expect(result.ok(), path + ' ' + await result.text()).toBeTruthy();
    return result.json();
  };
}

async function login(page: Page, email: string) {
  await page.goto('/');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Operations overview' })).toBeVisible();
}

function tapNav(page: Page, name: string) {
  return page.getByRole('navigation', { name: 'Mobile workspace' }).getByRole('button', { name, exact: true }).click();
}

async function enter(page: Page, code: string) {
  await page.getByLabel('Crate code', { exact: true }).fill(code);
  await page.getByRole('button', { name: 'Enter code', exact: true }).click();
}

async function addScans(page: Page, codes: string[]) {
  for (const code of codes) {
    await enter(page, code);
    await expect(page.getByText(code + ' added for review. Custody unchanged.', { exact: true })).toBeVisible();
  }
}

async function openShipment(page: Page, reference: string) {
  await tapNav(page, 'Shipments');
  await page.getByRole('button', { name: new RegExp(reference) }).click();
}

async function receive(page: Page, codes: string[]) {
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Scan receipt' }).click();
  await addScans(page, codes);
  await page.getByRole('button', { name: 'Review selection' }).click();
  await page.getByRole('button', { name: 'Confirm receipt', exact: true }).click();
  await dialog.getByRole('button', { name: 'Confirm receipt', exact: true }).click();
  await expect(dialog.getByText(codes.length + ' received', { exact: true }).first()).toBeVisible();
}

async function registerFarmer(page: Page, name: string) {
  await page.getByRole('button', { name: 'Register farmer' }).click();
  await page.getByLabel('Full name').fill(name);
  await page.getByRole('button', { name: 'Save farmer' }).click();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
}

test('Chrome: supervisor shipment directions, status order, and receipt shortcuts', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const partner = { id: randomUUID(), name: 'Cedar Warehouse', kind: 'Warehouse' };
  await page.route('**/api/v1/overview', async route => {
    const original = await route.fetch();
    const overview = await original.json();
    const actor = await (await page.request.get('/api/v1/auth/session')).json();
    const field = overview.locations.find((site: { name: string }) => site.name === 'Willow Farm');
    const make = (reference: string, state: string, direction: 'in' | 'out', received: number, own = true): Shipment => {
      const [origin, destination] = direction === 'in' ? [partner, field] : [field, partner];
      const driver = { id: randomUUID(), displayName: 'Demo Driver' };
      return { id: randomUUID(), reference, state, origin, destination, originId: origin.id, destinationId: destination.id,
        driver, driverId: driver.id, vehicle: 'DEMO-VAN', purpose: direction === 'in' ? 'DISTRIBUTION' : 'RETURN',
        recipientId: direction === 'in' ? (own ? actor.id : randomUUID()) : null, recipient: null,
        plannerId: direction === 'out' && own ? actor.id : randomUUID(), pickupAt: null, version: 1,
        dispatchedAt: state === 'DRAFT' ? null : '2026-12-04T10:00:00.000Z', cases: [], batches: [],
        items: Array.from({ length: 3 }, (_, index) => ({ crateId: randomUUID(), active: state !== 'DRAFT' && index >= received,
          receivedAt: index < received ? '2026-12-04T11:00:00.000Z' : null,
          crate: { code: 'TEST-CRATE-' + index, type: 'Vented produce crate', stockState: direction === 'in' ? 'EMPTY' : 'FILLED' } })),
      };
    };
    await route.fulfill({ response: original, json: { ...overview, shipments: [
      make('OUT-RECEIVED', 'RECEIVED', 'out', 3), make('IN-RECONCILED', 'RECONCILED', 'in', 3),
      make('IN-RECEIVED', 'RECEIVED', 'in', 3), make('OUT-DRAFT', 'DRAFT', 'out', 0),
      make('IN-OTHER-SUPERVISOR', 'DISPATCHED', 'in', 0, false), make('OUT-PARTIAL', 'PARTIALLY_RECEIVED', 'out', 1),
      make('IN-NEW', 'DISPATCHED', 'in', 0), make('OUT-RECONCILED', 'RECONCILED', 'out', 3),
      make('OUT-TRANSIT', 'DISPATCHED', 'out', 0), make('IN-PARTIAL', 'PARTIALLY_RECEIVED', 'in', 1),
      make('OUT-OTHER-SUPERVISOR', 'DISPATCHED', 'out', 0, false),
    ] } });
  });

  await login(page, 'supervisor@example.test');
  await tapNav(page, 'Shipments');
  const incoming = 'Incoming shipments — Receive from FarmMate shop';
  const outgoing = 'Outgoing shipments — Returned to FarmMate warehouse';
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([incoming, outgoing, 'Completed shipments']);
  const inbound = page.getByRole('region', { name: incoming });
  const outbound = page.getByRole('region', { name: outgoing });
  const complete = page.getByRole('region', { name: 'Completed shipments' });
  await expect(inbound.getByRole('heading', { level: 3 })).toHaveText(['IN-PARTIAL', 'IN-NEW', 'IN-RECEIVED']);
  await expect(outbound.getByRole('heading', { level: 3 })).toHaveText(['OUT-TRANSIT', 'OUT-PARTIAL', 'OUT-RECEIVED', 'OUT-DRAFT']);
  await expect(complete.getByText('Completed / Reconciled')).toHaveCount(2);
  await expect(page.getByText(/OTHER-SUPERVISOR/)).toHaveCount(0);
  await expect(outbound.getByText('In transit', { exact: true })).toBeVisible();
  await expect(outbound.getByText('Awaiting reconciliation', { exact: true })).toBeVisible();
  await expect(outbound.getByRole('button', { name: 'Scan receipt' })).toHaveCount(0);
  const partial = inbound.getByRole('listitem').filter({ hasText: 'IN-PARTIAL' });
  await expect(partial.getByText('Partially received', { exact: true })).toBeVisible();
  await expect(partial.locator('dl')).toHaveText('Expected3Received1Outstanding2');
  await expect(partial.locator('time')).toHaveAttribute('datetime', '2026-12-04T10:00:00.000Z');
  for (const width of [320, 360, 390, 430, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await partial.getByRole('button', { name: 'Scan receipt' }).click();
  await expect(page.getByRole('heading', { name: 'Capture receipt batch' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start camera' })).toBeEnabled();
  await page.getByRole('button', { name: 'Shipment details' }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'IN-PARTIAL' })).toBeVisible();
});

async function issue(page: Page, codes: string[], image?: string) {
  await page.getByRole('button', { name: 'Issue crates to farmer' }).click();
  if (image) {
    await page.evaluate(src => sessionStorage.setItem('test-qr', src), image);
    await page.getByRole('button', { name: 'Start camera' }).click();
    await expect(page.getByText(codes[0] + ' added for review. Custody unchanged.', { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(codes[0] + ' is already selected.', { exact: true })).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Stop camera' }).click();
    await expect(page.getByText('1 distinct crates selected')).toBeVisible();
  }
  await addScans(page, image ? codes.slice(1) : codes);
  await page.getByRole('button', { name: 'Review farmer crates' }).click();
  await page.getByRole('button', { name: 'Confirm farmer handover' }).click();
  await expect(page.getByText(codes.length + ' outstanding', { exact: true })).toBeVisible();
}

test('Chrome mobile: shop to supervisor, two farmer allocations, partial returns, offline replay and stock at shop', async ({ page, context, playwright }) => {
  test.setTimeout(150_000);
  await installQrCamera(context);
  await page.setViewportSize({ width: 390, height: 844 });
  const fixture = await playwright.request.newContext({ baseURL: origin });
  const shop = await client(fixture, 'warehouse@example.test');
  const setup = await shop('/overview');
  const warehouse = setup.locations.find((site: { name: string }) => site.name === 'Cedar Warehouse').id;
  const target = (await shop('/destinations?origin=' + warehouse)).find((site: { name: string }) => site.name === 'Willow Farm');
  const recipient = target.supervisors.find((person: { displayName: string }) => person.displayName === 'Demo Field Supervisor').id;
  const driver = setup.drivers.find((person: { displayName: string }) => person.displayName === 'Demo Driver 001').id;
  const codes = Array.from({ length: 11 }, (_, index) => 'UI-FC-' + run + '-' + index);
  const crates = [];
  for (const code of codes) crates.push(await shop('/crates', { site: warehouse, code, type: 'Fictional browser crate', tareKg: null }));
  const { image } = await shop('/crates/' + crates[0].id + '/label');
  const incoming = 'UI-FIELD-' + run;
  const start = await shop('/shipments', { reference: incoming, origin: warehouse, destination: target.id, recipient, driver, vehicle: 'DEMO-VAN', purpose: 'DISTRIBUTION' });
  await shop('/shipments/' + start.id + '/manifest', { version: 0, crates: crates.slice(0, 10).map(crate => crate.id) }, 'PUT');
  await shop('/shipments/' + start.id + '/dispatch', { version: 1 });
  await fixture.dispose();

  await login(page, 'supervisor@example.test');
  await openShipment(page, incoming);
  await receive(page, codes.slice(0, 10));
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await tapNav(page, 'Farmers');
  await expect(page.getByRole('heading', { name: 'Field supervisor dashboard' })).toBeVisible();
  const farmerA = 'Browser Farmer A ' + run;
  const farmerB = 'Browser Farmer B ' + run;
  await registerFarmer(page, farmerA);
  await issue(page, codes.slice(0, 6), image);
  await page.getByRole('button', { name: 'Back to farmers' }).click();
  await registerFarmer(page, farmerB);
  await issue(page, codes.slice(6, 10));
  await page.getByRole('button', { name: 'Back to farmers' }).click();
  await page.getByLabel('Search farmers').fill(farmerA);
  await page.getByRole('button', { name: new RegExp(farmerA) }).click();
  await page.getByRole('button', { name: 'Receive crates from farmer' }).click();
  await enter(page, codes[6]);
  await expect(page.getByText('Crate is not eligible', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Report farmer exception' }).click();
  await page.getByLabel('Evidence').fill('Fictional wrong-farmer scan');
  await page.getByRole('button', { name: 'Save farmer exception' }).click();
  await expect(page.getByText('Fictional wrong-farmer scan')).toBeVisible();
  await page.getByRole('button', { name: 'Receive crates from farmer' }).click();
  await context.setOffline(true);
  try {
    await enter(page, codes[0]);
    await expect(page.getByText('Locally captured · pending synchronization.')).toBeVisible();
  } finally { await context.setOffline(false); }
  await page.getByRole('button', { name: 'Add synchronized scans' }).click();
  await addScans(page, codes.slice(1, 4));
  await page.getByRole('button', { name: 'Review farmer crates' }).click();
  const route = '**/api/v1/farmers/*/returns';
  await page.route(route, async intercepted => {
    const response = await intercepted.fetch();
    expect(response.ok()).toBeTruthy();
    await intercepted.abort('failed');
  });
  await page.getByRole('button', { name: 'Confirm farmer return' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Confirmation outcome unknown' })).toBeVisible();
  await page.unroute(route);
  await tapNav(page, 'Activity');
  await page.getByRole('button', { name: 'Recover attempt' }).click();
  await expect(page.getByRole('button', { name: 'Recover attempt' })).toHaveCount(0);
  await tapNav(page, 'Farmers');
  await page.getByRole('button', { name: new RegExp(farmerA) }).click();
  await expect(page.getByText('2 outstanding', { exact: true }).last()).toBeVisible();
  await expect(page.getByText('4 crates', { exact: true })).toHaveCount(1);
  await expect(page.getByRole('listitem').filter({ hasText: 'Return from farmer' }).filter({ hasText: 'Demo Field Supervisor' })).toBeVisible();
  await page.getByRole('button', { name: 'Back to farmers' }).click();
  await page.getByRole('button', { name: new RegExp(farmerB) }).click();
  await page.getByRole('button', { name: 'Receive crates from farmer' }).click();
  await addScans(page, codes.slice(6, 8));
  await page.getByRole('button', { name: 'Review farmer crates' }).click();
  await page.getByRole('button', { name: 'Confirm farmer return' }).click();
  await expect(page.getByText('2 outstanding', { exact: true }).last()).toBeVisible();

  await tapNav(page, 'Shipments');
  await page.getByRole('button', { name: 'New return to shop' }).click();
  const outgoing = 'UI-SHOP-' + run;
  await page.getByLabel('Shipment reference').fill(outgoing);
  await page.getByLabel('Destination').selectOption({ label: 'Cedar Warehouse' });
  await page.getByRole('button', { name: 'Save shipment draft' }).click();
  await page.getByRole('button', { name: 'Scan manifest' }).click();
  const returned = [...codes.slice(0, 4), ...codes.slice(6, 8)];
  await addScans(page, returned);
  await page.getByRole('button', { name: 'Review selection' }).click();
  await page.getByRole('button', { name: 'Save manifest' }).click();
  await page.getByRole('button', { name: 'Verify and confirm dispatch' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm dispatch', exact: true }).click();
  await expect(page.getByRole('dialog').getByText('Dispatched', { exact: true })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await tapNav(page, 'Account');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  await login(page, 'shop-receiver@example.test');
  await openShipment(page, outgoing);
  await receive(page, returned);
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await tapNav(page, 'Account');
  await page.getByRole('button', { name: 'Inventory', exact: true }).click();
  const filled = page.getByRole('button', { name: new RegExp(codes[0] + '.*Filled awaiting shop review') });
  await expect(filled).toBeVisible();
  await expect(page.getByRole('button', { name: new RegExp(codes[10] + '.*Empty available at shop') })).toBeVisible();
  await filled.click();
  await expect(page.getByRole('dialog').getByRole('listitem').filter({ hasText: 'Received' })
    .filter({ hasText: 'Demo Shop Receiver' })).toBeVisible();
  await expect(page.getByRole('dialog').getByText('It is not approved for stock.', { exact: false })).toBeVisible();
});
