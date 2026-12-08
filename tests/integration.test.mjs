import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const origin = process.env.CRATETRACK_ORIGIN || 'http://localhost:3000';
const password = process.env.CRATETRACK_DEMO_PASSWORD || readFileSync(new URL('../.local/demo-access.txt', import.meta.url), 'utf8').trim();
const prefix = (process.env.CRATETRACK_TEST_API || origin) + '/api/v1';
const run = Date.now().toString(36).toUpperCase();
const accounts = new Map();

async function account(email) {
  if (accounts.has(email)) return accounts.get(email);
  const login = await fetch(prefix + '/auth/login', { method: 'POST', headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }) });
  assert.equal(login.status, 200, await login.clone().text());
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const session = await fetch(prefix + '/auth/session', { headers: { cookie } });
  const actor = await session.json();
  assert.ok(actor.csrf);
  const client = {
    actor,
    async request(path, { method = 'GET', body, id = randomUUID(), csrf = actor.csrf, captureActor = actor.id } = {}) {
      const headers = { cookie, origin, 'x-csrf-token': csrf, 'idempotency-key': id, 'x-capture-actor': captureActor };
      if (body !== undefined) headers['content-type'] = 'application/json';
      const response = await fetch(prefix + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
      return { status: response.status, body: await response.json() };
    },
  };
  accounts.set(email, client);
  return client;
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

test('Farmer custody: two farmers, partial returns, affected custodian, scopes, and return to shop', async () => {
  const shop = await account('warehouse@example.test');
  const supervisor = await account('supervisor@example.test');
  const other = await account('supervisor-alt@example.test');
  const receiver = await account('shop-receiver@example.test');
  const admin = await account('admin@example.test');
  const { locations, drivers } = await ok(admin, '/overview');
  const warehouse = locations.find(site => site.name === 'Cedar Warehouse').id;
  const field = locations.find(site => site.name === 'Willow Farm').id;
  const driver = drivers.find(person => person.displayName === 'Demo Driver 001').id;
  const register = name => ok(supervisor, '/farmers', post({ site: field, name }));
  const farmerA = await register('Farmer A ' + run);
  const farmerB = await register('Farmer B ' + run);
  const a = '/farmers/' + farmerA.id;
  const b = '/farmers/' + farmerB.id;
  assert.equal((await other.request(a)).status, 404);
  assert.equal((await shop.request('/farmers', post({ site: warehouse, name: 'Unauthorized' }))).status, 403);
  assert.ok(!(await ok(other, '/farmers')).some(farmer => farmer.id === farmerA.id));
  assert.equal((await supervisor.request('/farmers', post({ site: warehouse, name: 'Out of scope' }))).status, 403);

  const crates = [];
  for (let i = 0; i <= 11; i++) crates.push(await ok(shop, '/crates', post({ site: warehouse, code: 'FC-' + run + '-' + i,
    type: 'Fictional crate', tareKg: null })));
  const shipment = await ok(shop, '/shipments', post({ reference: 'FC-IN-' + run, origin: warehouse, destination: field,
    recipient: supervisor.actor.id, driver, vehicle: 'VAN-TEST', purpose: 'DISTRIBUTION' }));
  const base = '/shipments/' + shipment.id;
  await ok(shop, base + '/manifest', { method: 'PUT', body: { version: 0, crates: crates.slice(0, 10).map(crate => crate.id) } });
  await ok(shop, base + '/dispatch', post({ version: 1 }));
  assert.equal((await other.request(base + '/receipts', post({ version: 2, crates: [crates[0].id] }))).status, 404);
  assert.equal((await receiver.request(base + '/receipts', post({ version: 2, crates: [crates[0].id] }))).status, 403);
  assert.equal((await ok(supervisor, base + '/receipts', post({ version: 2, crates: crates.slice(0, 10).map(c => c.id) }))).remaining, 0);

  const scan = async (farmer, action, crate) => ok(supervisor, '/observations', post({ clientId: randomUUID(), site: field,
    farmerId: farmer.id, farmerAction: action, input: crate.code, capturedAt: new Date().toISOString() }));
  const batch = async (farmer, action, list) => {
    const results = await Promise.all(list.map(crate => scan(farmer, action, crate)));
    assert.ok(results.every(item => item.crate));
    return results.map(item => item.id);
  };
  const first = await batch(farmerA, 'ISSUE', crates.slice(0, 6));
  const duplicate = await scan(farmerA, 'ISSUE', crates[0]);
  assert.equal((await ok(supervisor, a)).allocations.length, 0);
  const issue = { ...post({ scans: [first[0], ...first, duplicate.id] }), id: randomUUID() };
  const issued = await ok(supervisor, a + '/issues', issue);
  assert.equal(issued.count, 6);
  assert.deepEqual(await ok(supervisor, a + '/issues', issue), issued);
  assert.equal((await other.request(a + '/issues', issue)).status, 404);
  assert.equal((await scan(farmerB, 'ISSUE', crates[0])).crate, null);
  await ok(supervisor, b + '/issues', post({ scans: await batch(farmerB, 'ISSUE', crates.slice(6, 10)) }));
  assert.equal((await ok(supervisor, '/crates/' + crates[0].id)).farmer.id, farmerA.id);

  const wrong = await scan(farmerA, 'RETURN', crates[6]);
  assert.equal(wrong.crate, null);
  assert.equal((await supervisor.request(a + '/returns', post({ scans: [wrong.id] }))).status, 409);
  const wrongContext = await scan(farmerB, 'RETURN', crates[6]);
  assert.equal((await supervisor.request(a + '/returns', post({ scans: [wrongContext.id] }))).status, 409);
  const offlineEvent = { clientId: randomUUID(), site: field, farmerId: farmerA.id, farmerAction: 'RETURN',
    input: crates[0].code, capturedAt: new Date().toISOString() };
  const payload = post({ events: [offlineEvent] });
  const replay = (await ok(supervisor, '/sync/events', payload)).results[0];
  assert.equal(replay.status, 'ACCEPTED');
  assert.equal((await ok(supervisor, '/sync/events', payload)).results[0].id, replay.id);
  assert.equal((await ok(other, '/sync/events', payload)).results[0].status, 'REJECTED');
  const returning = { ...post({ scans: [replay.id, ...await batch(farmerA, 'RETURN', crates.slice(1, 4))] }), id: randomUUID() };
  const returned = await ok(supervisor, a + '/returns', returning);
  assert.equal(returned.count, 4);
  assert.deepEqual(await ok(supervisor, a + '/returns', returning), returned);
  assert.equal((await supervisor.request(a + '/returns', { ...returning, id: randomUUID() })).status, 409);
  await ok(supervisor, b + '/returns', post({ scans: await batch(farmerB, 'RETURN', crates.slice(6, 8)) }));
  const roster = await ok(supervisor, '/farmers');
  assert.deepEqual(roster.filter(row => [farmerA.id, farmerB.id].includes(row.id)).map(row => [row.issued, row.returned, row.outstanding]),
    [[6, 4, 2], [4, 2, 2]]);
  const farmerCase = await ok(supervisor, a + '/cases', post({ kind: 'MISSING', crateCode: crates[4].code, evidence: 'Fictional missing crate evidence' }));
  await ok(supervisor, b + '/cases', post({ kind: 'DISPUTED', crateCode: crates[8].code, evidence: 'Fictional disputed handover evidence' }));
  assert.ok((await ok(supervisor, a)).cases.some(item => item.id === farmerCase.id));
  assert.equal((await ok(supervisor, '/crates/' + crates[4].id)).farmer.id, farmerA.id);
  const send = await ok(supervisor, '/shipments', post({ reference: 'FC-OUT-' + run, origin: field, destination: warehouse,
    driver, vehicle: 'VAN-TEST', purpose: 'RETURN' }));
  const sendPath = '/shipments/' + send.id;
  assert.equal((await supervisor.request(sendPath + '/manifest', { method: 'PUT', body: { version: 0, crates: [crates[4].id] } })).status, 409);
  const filled = [...crates.slice(0, 4), ...crates.slice(6, 8)];
  await ok(supervisor, sendPath + '/manifest', { method: 'PUT', body: { version: 0, crates: filled.map(c => c.id) } });
  await ok(supervisor, sendPath + '/dispatch', post({ version: 1 }));
  await ok(receiver, sendPath + '/receipts', post({ version: 2, crates: filled.map(c => c.id) }));
  const atShop = await ok(admin, '/crates/' + crates[0].id);
  assert.equal(atShop.location.id, warehouse);
  assert.equal(atShop.stockState, 'AWAITING_REVIEW');
  assert.equal((await ok(admin, '/crates/' + crates[10].id)).stockState, 'EMPTY');
  const approval = await admin.request('/crates/' + crates[0].id + '/stock-approval', post({ note: 'Fictional review evidence' }));
  if (process.env.CRATETRACK_ENABLE_STOCK_REVIEW === '1') {
    assert.equal(approval.status, 201);
    assert.equal((await ok(admin, '/crates/' + crates[0].id)).stockState, 'APPROVED');
    assert.ok((await ok(admin, '/overview')).audit.some(event => event.action === 'STOCK_APPROVED' && event.resourceId === crates[0].id));
  } else {
    assert.equal(approval.status, 403);
    assert.equal((await ok(admin, '/crates/' + crates[0].id)).stockState, 'AWAITING_REVIEW');
  }
  const byAction = Object.fromEntries(atShop.history.map(event => [event.action, event]));
  assert.deepEqual(atShop.history.map(event => event.action).reverse(),
    ['REGISTERED', 'DISPATCHED', 'RECEIVED', 'FARMER_ISSUED', 'FARMER_RETURNED', 'DISPATCHED', 'RECEIVED']);
  for (const action of ['FARMER_ISSUED', 'FARMER_RETURNED']) {
    assert.equal(byAction[action].actorId, supervisor.actor.id);
    assert.equal(byAction[action].actorName, supervisor.actor.name);
  }
  assert.ok(atShop.history.filter(event => event.action === 'RECEIVED').some(event => event.actorId === receiver.actor.id));
  assert.equal(atShop.history.filter(event => event.action === 'FARMER_RETURNED').length, 1);

  const concurrent = await ok(shop, '/shipments', post({ reference: 'FC-RACE-' + run, origin: warehouse, destination: field,
    recipient: supervisor.actor.id, driver, vehicle: 'VAN-TEST', purpose: 'DISTRIBUTION' }));
  const racePath = '/shipments/' + concurrent.id;
  await ok(shop, racePath + '/manifest', { method: 'PUT', body: { version: 0, crates: [crates[11].id] } });
  await ok(shop, racePath + '/dispatch', post({ version: 1 }));
  await ok(supervisor, racePath + '/receipts', post({ version: 2, crates: [crates[11].id] }));
  const [aEvidence, bEvidence] = await Promise.all([scan(farmerA, 'ISSUE', crates[11]), scan(farmerB, 'ISSUE', crates[11])]);
  const raced = await Promise.all([
    supervisor.request(a + '/issues', post({ scans: [aEvidence.id] })),
    supervisor.request(b + '/issues', post({ scans: [bEvidence.id] })),
  ]);
  assert.deepEqual(raced.map(result => result.status).sort(), [201, 409]);
  assert.equal((await ok(supervisor, '/crates/' + crates[11].id)).history.filter(event => event.action === 'FARMER_ISSUED').length, 1);
});
