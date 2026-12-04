import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const origin = process.env.CRATETRACK_ORIGIN || 'http://localhost:3000';
const password = process.env.CRATETRACK_DEMO_PASSWORD || readFileSync(new URL('../.local/demo-access.txt', import.meta.url), 'utf8').trim();
const prefix = (process.env.CRATETRACK_TEST_API || origin) + '/api/v1';
const run = Date.now().toString(36).toUpperCase();

async function account(email) {
  const login = await fetch(prefix + '/auth/login', { method: 'POST', headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }) });
  assert.equal(login.status, 200, await login.clone().text());
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const session = await fetch(prefix + '/auth/session', { headers: { cookie } });
  const actor = await session.json();
  assert.ok(actor.csrf);
  return {
    actor,
    async request(path, { method = 'GET', body, id = randomUUID(), csrf = actor.csrf, captureActor = actor.id } = {}) {
      const headers = { cookie, origin, 'x-csrf-token': csrf, 'idempotency-key': id, 'x-capture-actor': captureActor };
      if (body !== undefined) headers['content-type'] = 'application/json';
      const response = await fetch(prefix + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
      return { status: response.status, body: await response.json() };
    },
  };
}

async function ok(account, path, options) {
  const result = await account.request(path, options);
  assert.ok(result.status >= 200 && result.status < 300, path + ': ' + JSON.stringify(result));
  return result.body;
}
const post = body => ({ method: 'POST', body });

test('PostgreSQL-backed crate, QR, dispatch, partial receipt, exceptions, reconciliation and audit', async () => {
  assert.equal((await fetch(prefix + '/overview')).status, 401);
  const warehouse = await account('warehouse@example.test');
  const receiver = await account('receiver@example.test');
  const driver = await account('driver@example.test');
  const admin = await account('admin@example.test');
  const auditor = await account('auditor@example.test');
  const overview = await ok(admin, '/overview');
  const originId = overview.locations.find(site => site.name === 'Cedar Warehouse').id;
  const destination = overview.locations.find(site => site.name === 'Willow Farm').id;
  const input = { code: 'QA-A-' + run, type: 'Test crate', site: originId, tareKg: 1.35 };
  const csrfFailure = await warehouse.request('/crates', { ...post(input), csrf: 'invalid' });
  assert.equal(csrfFailure.status, 403);
  assert.equal((await receiver.request('/crates', post(input))).status, 403);
  assert.equal((await auditor.request('/crates', post(input))).status, 403);
  const a = await ok(warehouse, '/crates', post(input));
  const b = await ok(warehouse, '/crates', post({ ...input, code: 'QA-B-' + run }));
  assert.equal((await warehouse.request('/crates', post(input))).status, 409);
  const original = await ok(warehouse, '/crates/' + a.id + '/label');
  assert.match(original.image, /^data:image\/png;base64,/);
  assert.deepEqual(await ok(warehouse, '/crates/' + a.id + '/label'), original);
  const scan = { clientId: randomUUID(), site: originId, input: a.code, capturedAt: new Date().toISOString() };
  const captured = await ok(warehouse, '/observations', post(scan));
  assert.equal((await ok(warehouse, '/observations', post(scan))).id, captured.id);
  assert.equal((await warehouse.request('/observations', post({ ...scan, input: b.code }))).status, 409);
  const offline = { ...scan, clientId: randomUUID(), input: b.code };
  assert.equal((await warehouse.request('/sync/events', { ...post({ events: [offline] }), captureActor: receiver.actor.id })).status, 403);
  const accepted = await ok(warehouse, '/sync/events', post({ events: [offline] }));
  assert.equal(accepted.results[0].status, 'ACCEPTED');
  assert.equal((await ok(warehouse, '/crates/' + b.id)).history.length, 1);
  const draft = { origin: originId, destination, driver: driver.actor.id, purpose: 'DISTRIBUTION', vehicle: 'Fictional QA VAN', reference: 'QA-SH-' + run };
  const shipment = await ok(warehouse, '/shipments', post(draft));
  const competing = await ok(warehouse, '/shipments', post({ ...draft, reference: 'QA-COMP-' + run }));
  const base = '/shipments/' + shipment.id;
  const manifest = { version: 0, crates: [a.id, b.id, a.id] };
  await ok(warehouse, base + '/manifest', { method: 'PUT', body: manifest });
  await ok(warehouse, '/shipments/' + competing.id + '/manifest', { method: 'PUT', body: { version: 0, crates: [a.id] } });
  assert.equal((await driver.request(base + '/dispatch', post({ version: 1 }))).status, 404);
  const key = randomUUID();
  await ok(warehouse, base + '/dispatch', { ...post({ version: 1 }), id: key });
  await ok(warehouse, base + '/dispatch', { ...post({ version: 1 }), id: key });
  assert.equal((await warehouse.request('/shipments/' + competing.id + '/dispatch', post({ version: 1 }))).status, 409);
  assert.equal((await driver.request(base + '/receipts', post({ version: 2, crates: [a.id] }))).status, 403);
  await ok(driver, base + '/pickup', post({}));
  assert.equal((await ok(admin, '/crates/' + a.id)).history.length, 2);
  assert.equal((await ok(admin, '/crates/' + b.id)).custodian.id, driver.actor.id);
  await ok(receiver, base + '/cases', post({ kind: 'UNEXPECTED', site: destination, crateCode: 'CT-UNKNOWN', note: 'Fictional test discrepancy' }));
  assert.equal((await receiver.request(base + '/receipts', post({ version: 2, crates: [a.id] }))).status, 409);
  const receiptKey = randomUUID();
  const receipt = { version: 3, crates: [a.id, a.id] };
  const first = await ok(receiver, base + '/receipts', { ...post(receipt), id: receiptKey });
  assert.equal(first.count, 1);
  assert.equal(first.remaining, 1);
  assert.deepEqual(await ok(receiver, base + '/receipts', { ...post(receipt), id: receiptKey }), first);
  assert.equal((await ok(admin, '/crates/' + a.id)).location.id, destination);
  const outstanding = await ok(admin, '/crates/' + b.id);
  assert.equal(outstanding.location.id, originId);
  assert.equal(outstanding.custodian.id, driver.actor.id);
  assert.equal((await receiver.request(base + '/reconcile', post({ version: 4 }))).status, 409);
  const partial = (await ok(admin, '/overview')).shipments.find(item => item.id === shipment.id);
  assert.equal(partial.state, 'PARTIALLY_RECEIVED');
  assert.equal(partial.items.filter(item => item.active).length, 1);
  await ok(receiver, base + '/receipts', post({ version: 4, crates: [b.id] }));
  await ok(admin, base + '/cases/' + partial.cases[0].id + '/resolve', post({ note: 'Fictional receiving investigation complete' }));
  await ok(receiver, base + '/reconcile', post({ version: 6 }));
  const review = await ok(auditor, '/overview');
  assert.ok(review.audit.some(event => event.action === 'RECEIPT_CONFIRMED' && event.resourceId === shipment.id));
  assert.equal(review.shipments.find(item => item.id === shipment.id).state, 'RECONCILED');
  assert.equal((await ok(admin, '/crates/' + a.id)).history.filter(event => event.action === 'RECEIVED').length, 1);
  await ok(auditor, '/auth/logout', post({}));
  assert.equal((await auditor.request('/overview')).status, 401);
});

test('PostgreSQL serializes competing dispatches and rejects stale driver re-verification', async () => {
  const admin = await account('admin@example.test');
  const warehouse = await account('warehouse@example.test');
  const overview = await ok(admin, '/overview');
  const originId = overview.locations.find(site => site.name === 'Cedar Warehouse').id;
  const destination = overview.locations.find(site => site.name === 'Willow Farm').id;
  const original = overview.drivers.find(item => item.displayName === 'Demo Driver 001').id;
  const alternate = overview.drivers.find(item => item.displayName === 'Demo Driver 002').id;
  const crate = await ok(warehouse, '/crates', post({ code: 'RACE-' + run, type: 'Test crate', site: originId, tareKg: null }));
  const base = { origin: originId, destination, driver: original, purpose: 'DISTRIBUTION', vehicle: 'Fictional QA VAN' };
  const first = await ok(warehouse, '/shipments', post({ ...base, reference: 'RACE-1-' + run }));
  const second = await ok(warehouse, '/shipments', post({ ...base, reference: 'RACE-2-' + run }));
  const one = '/shipments/' + first.id;
  const two = '/shipments/' + second.id;
  for (const path of [one, two]) {
    await ok(warehouse, path + '/manifest', { method: 'PUT', body: { version: 0, crates: [crate.id] } });
  }
  await ok(warehouse, one + '/driver', { method: 'PUT', body: { version: 1, driver: alternate } });
  assert.equal((await warehouse.request(one + '/dispatch', post({ version: 1 }))).status, 409);
  const outcomes = await Promise.all([
    warehouse.request(one + '/dispatch', post({ version: 2 })),
    warehouse.request(two + '/dispatch', post({ version: 1 })),
  ]);
  assert.deepEqual(outcomes.map(item => item.status).sort(), [201, 409]);
  const detail = await ok(admin, '/crates/' + crate.id);
  assert.equal(detail.history.filter(item => item.action === 'DISPATCHED').length, 1);
  assert.equal((await ok(admin, '/overview')).shipments.filter(shipment => shipment.items.some(item => item.crateId === crate.id && item.active)).length, 1);
});
