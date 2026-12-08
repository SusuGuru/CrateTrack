import { api, ApiError, type Actor, type CrateDetail, type Overview, type Shipment, type Site, type Destination } from '../data';

export const stages = ['Warehouse dispatch', 'Supervisor receipt', 'Issue to farmers', 'Farmer returns',
  'Return dispatch', 'Warehouse receipt'];
const accounts = { warehouse: 'warehouse@example.test', supervisor: 'supervisor@example.test',
  receiver: 'shop-receiver@example.test', auditor: 'auditor@example.test' };
type Role = keyof typeof accounts;
const all = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const returned = [0, 1, 2, 3, 6, 7];
export type Task = { stage: number; role: Role; kind: 'dispatch' | 'receipt' | 'issue' | 'return' | 'reconcile';
  title: string; instruction: string; slots: number[]; outbound?: boolean; farmer?: 'A' | 'B' };

export const tasks: Task[] = [
  { stage: 0, role: 'warehouse', kind: 'dispatch', title: 'Send ten empty crates',
    instruction: 'Create a shipment from Cedar Warehouse to the named Field Supervisor. Scan the ten empty crates, review the manifest, and confirm handover to the driver.', slots: all },
  { stage: 1, role: 'supervisor', kind: 'receipt', title: 'Receive the first eight crates',
    instruction: 'Open the incoming shipment at Willow Farm. Confirm eight crates first so you can see the two outstanding crates remain with the driver.', slots: all.slice(0, 8) },
  { stage: 1, role: 'supervisor', kind: 'receipt', title: 'Receive the last two crates',
    instruction: 'Scan and confirm the final two crates. The shipment is fully received and awaiting reconciliation.', slots: all.slice(8) },
  { stage: 1, role: 'supervisor', kind: 'reconcile', title: 'Reconcile the incoming shipment',
    instruction: 'Close the shipment after all ten receipts are recorded. Reconciliation closes the shipment without transferring custody again.', slots: [] },
  { stage: 2, role: 'supervisor', kind: 'issue', farmer: 'A', title: 'Issue six crates to Farmer A',
    instruction: 'Open Farmer A, scan the six assigned crate identities, and confirm the handover. They become outstanding with Farmer A.', slots: all.slice(0, 6) },
  { stage: 2, role: 'supervisor', kind: 'issue', farmer: 'B', title: 'Issue four crates to Farmer B',
    instruction: 'Open Farmer B and confirm a separate handover for the remaining four empty crates.', slots: all.slice(6) },
  { stage: 3, role: 'supervisor', kind: 'return', farmer: 'A', title: 'Accept four filled crates from Farmer A',
    instruction: 'Scan and confirm four of the farmer’s assigned crates. Two remain outstanding with Farmer A.', slots: returned.slice(0, 4) },
  { stage: 3, role: 'supervisor', kind: 'return', farmer: 'B', title: 'Accept two filled crates from Farmer B',
    instruction: 'Scan and confirm two assigned crates. Farmer B keeps two, and the supervisor now holds six filled crates.', slots: returned.slice(4) },
  { stage: 4, role: 'supervisor', kind: 'dispatch', outbound: true, title: 'Send the six filled crates back',
    instruction: 'Create a return shipment from Willow Farm to Cedar Warehouse. Scan and review the six filled crates before confirming dispatch to the driver.', slots: returned },
  { stage: 5, role: 'receiver', kind: 'receipt', outbound: true, title: 'Receive six filled crates at the warehouse',
    instruction: 'Open the in-transit return and scan the six crates. Confirmation moves them to the warehouse receiver and puts the filled crates into awaiting review.', slots: returned },
  { stage: 5, role: 'receiver', kind: 'reconcile', outbound: true, title: 'Reconcile the warehouse return',
    instruction: 'Close the received return shipment. Crates remain filled and awaiting shop review.', slots: [] },
];

export const roleNames: Record<Role, string> = {
  warehouse: 'Warehouse officer', supervisor: 'Field Supervisor', receiver: 'Warehouse receiver', auditor: 'Auditor',
};
type Entry = { id: string; code: string };
export type Evidence = { id: string; method: 'Simulated scan' | 'Camera scan' | 'Manual entry' };
export type Run = { key: string; crates: Entry[]; farmers: Record<'A' | 'B', string>; done: number;
  scans: Record<string, Evidence>; reviewed: boolean; opened?: boolean; shipmentId?: string };
export const storageKey = 'cratetrack-guided-run-v1';
export const reference = (key: string, outbound?: boolean) => 'FM-' + (outbound ? 'RET-' : 'OUT-') + key;
const crateCode = (key: string, slot: number) => 'FM-CT-' + key + '-' + String(slot + 1).padStart(3, '0');

async function keyFor(input: string) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input)));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes.slice(0, 16), byte => byte.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

export async function actorFor(role: Role) {
  const current = await api<Actor>('/auth/session').catch(error => {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  });
  if (current?.email === accounts[role]) return current;
  if (current) await api('/auth/logout', { method: 'POST', csrf: current.csrf });
  const response = await fetch('/demo/session', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ role }), signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error((await response.json()).message || 'Could not switch demo roles.');
  const actor = await api<Actor>('/auth/session');
  if (actor.email !== accounts[role]) throw new Error('The demo role changed. Use only one active demo tab.');
  return actor;
}

async function write<T>(actor: Actor, key: string, path: string, body: unknown, method: 'POST' | 'PUT' = 'POST') {
  return api<T>(path, { method, body, csrf: actor.csrf, id: await keyFor(key) });
}

export async function setupRun(key: string): Promise<Run> {
  const warehouseActor = await actorFor('warehouse');
  const { locations } = await api<Overview>('/overview');
  const warehouse = siteNamed(locations, 'Cedar Warehouse');
  const crates = [];
  for (const slot of all) {
    const code = crateCode(key, slot);
    crates.push(await write<Entry>(warehouseActor, key + '/register/' + slot, '/crates',
      { code, site: warehouse.id, type: 'Vented produce crate', tareKg: 1.45 }));
  }
  const supervisor = await actorFor('supervisor');
  const { locations: fieldSites } = await api<Overview>('/overview');
  const field = siteNamed(fieldSites, 'Willow Farm');
  const makeFarmer = (letter: 'A' | 'B') => write<{ id: string }>(supervisor, key + '/farmer/' + letter,
    '/farmers', { site: field.id, name: 'Demo Farmer ' + letter + ' · ' + key });
  const a = await makeFarmer('A');
  const b = await makeFarmer('B');
  return { key, crates, farmers: { A: a.id, B: b.id }, done: 0, scans: {}, reviewed: false };
}

function siteNamed(sites: Site[], name: string) {
  const site = sites.find(item => item.name === name);
  if (!site) throw new Error('The demo location ' + name + ' is unavailable.');
  return site;
}

async function findShipment(run: Run, task: Task) {
  const overview = await api<Overview>('/overview');
  return overview.shipments.find(item => item.reference === reference(run.key, task.outbound));
}

export async function prepareTask(run: Run, task: Task) {
  const actor = await actorFor(task.role);
  if (task.farmer) {
    await api('/farmers/' + run.farmers[task.farmer]);
    return undefined;
  }
  const current = await findShipment(run, task);
  if (current) return current.id;
  if (task.kind !== 'dispatch') throw new Error('Complete the dispatch before opening this shipment.');
  const overview = await api<Overview>('/overview');
  const origin = siteNamed(overview.locations, task.outbound ? 'Willow Farm' : 'Cedar Warehouse');
  const destinations = await api<Destination[]>('/destinations?origin=' + origin.id);
  const destination = destinations.find(site => site.name === (task.outbound ? 'Cedar Warehouse' : 'Willow Farm'));
  const driver = overview.drivers.find(person => person.displayName === 'Demo Driver 001');
  const recipient = destination?.supervisors.find(person => person.displayName === 'Demo Field Supervisor');
  if (!destination || !driver || (!task.outbound && !recipient)) throw new Error('The demo route, driver, or supervisor is unavailable.');
  const shipment = await write<{ id: string }>(actor, reference(run.key, task.outbound) + '/draft', '/shipments', {
    reference: reference(run.key, task.outbound), origin: origin.id, destination: destination.id, driver: driver.id,
    recipient: task.outbound ? undefined : recipient?.id, vehicle: 'DEMO-VAN-01', purpose: task.outbound ? 'RETURN' : 'DISTRIBUTION',
  });
  return shipment.id;
}

export async function observe(run: Run, task: Task, input: string) {
  const actor = await actorFor(task.role);
  const siteName = task.farmer || (task.outbound ? task.kind === 'dispatch' : task.kind !== 'dispatch') ? 'Willow Farm' : 'Cedar Warehouse';
  const { locations } = await api<Overview>('/overview');
  const site = siteNamed(locations, siteName);
  return api<{ id: string; crate: Entry | null }>('/observations', { method: 'POST', csrf: actor.csrf, body: {
    site: site.id, input, clientId: crypto.randomUUID(), capturedAt: new Date().toISOString(),
    ...(task.farmer ? { farmerId: run.farmers[task.farmer], farmerAction: task.kind === 'issue' ? 'ISSUE' : 'RETURN' } : { shipmentId: run.shipmentId }),
  } });
}

export async function scanTask(run: Run, task: Task, input: string, method: Evidence['method']) {
  const result = await observe(run, task, input);
  const crate = result.crate;
  if (!crate || !task.slots.some(slot => run.crates[slot].id === crate.id)) throw new Error('This crate is outside the guided batch.');
  return { ...run, scans: { ...run.scans, [crate.id]: run.scans[crate.id] ?? { id: result.id, method } } };
}

const selected = (run: Run, task: Task) => task.slots.map(slot => run.crates[slot].id);
async function shipmentFor(run: Run, task: Task): Promise<Shipment> {
  const shipment = await findShipment(run, task);
  if (!shipment) throw new Error('Open the demo shipment before continuing.');
  return shipment;
}

export async function reviewTask(run: Run, task: Task) {
  if (task.slots.some(slot => !run.scans[run.crates[slot].id])) throw new Error('Scan all crates in the guided batch before reviewing.');
  if (task.kind === 'dispatch') {
    const actor = await actorFor(task.role);
    const shipment = await shipmentFor(run, task);
    const crates = selected(run, task);
    const unchanged = crates.length === shipment.items.length && crates.every(id => shipment.items.some(item => item.crateId === id));
    if (!unchanged) await write(actor, run.key + '/manifest/' + run.done, '/shipments/' + shipment.id + '/manifest',
      { version: shipment.version, crates }, 'PUT');
  }
}

export async function confirmTask(run: Run, task: Task) {
  const actor = await actorFor(task.role);
  const key = run.key + '/confirm/' + run.done;
  if (task.farmer) {
    await write(actor, key, '/farmers/' + run.farmers[task.farmer] + (task.kind === 'issue' ? '/issues' : '/returns'),
      { scans: selected(run, task).map(id => run.scans[id].id) });
    return;
  }
  const shipment = await shipmentFor(run, task);
  const path = '/shipments/' + shipment.id;
  const version = shipment.version;
  if (task.kind === 'dispatch' && shipment.state === 'DRAFT') await write(actor, key, path + '/dispatch', { version });
  if (task.kind === 'receipt') {
    const crates = selected(run, task);
    if (!crates.every(id => shipment.items.some(item => item.crateId === id && item.receivedAt))) {
      await write(actor, key, path + '/receipts', { version, crates });
    }
  }
  if (task.kind === 'reconcile' && shipment.state !== 'RECONCILED') await write(actor, key, path + '/reconcile', { version });
}

export type FinalCrate = CrateDetail & { history: (CrateDetail['history'][number] & {
  fromFarmerId: string | null; toFarmerId: string | null;
})[] };
export async function finalRecords(run: Run) {
  await actorFor('auditor');
  return Promise.all(run.crates.map(crate => api<FinalCrate>('/crates/' + crate.id)));
}

export function custody(run: Run, slot: number) {
  const done = run.done;
  if (returned.includes(slot) && done >= 10) return 'Warehouse · Awaiting review';
  if (returned.includes(slot) && done >= 9) return 'Driver · Filled in transit';
  if ((slot < 4 && done >= 7) || ([6, 7].includes(slot) && done >= 8)) return 'Supervisor · Filled';
  if (slot < 6 && done >= 5) return 'Farmer A · Outstanding';
  if (slot >= 6 && done >= 6) return 'Farmer B · Outstanding';
  if (done >= 3 || (done >= 2 && slot < 8)) return 'Supervisor · Empty';
  if (done >= 1) return 'Driver · Empty in transit';
  return 'Warehouse · Empty';
}
