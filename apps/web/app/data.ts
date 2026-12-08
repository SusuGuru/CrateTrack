import Dexie, { type EntityTable } from 'dexie';

export type Role = 'ADMIN' | 'OPERATIONS' | 'ORIGIN' | 'RECEIVER' | 'DRIVER' | 'AUDITOR' | 'FIELD_SUPERVISOR';
export type Site = { id: string; name: string; kind: string };
export type Person = { id: string; displayName: string };
export type Destination = Site & { supervisors: Person[] };
export type StockState = 'EMPTY' | 'FILLED' | 'AWAITING_REVIEW' | 'APPROVED';
export type FarmerAction = 'ISSUE' | 'RETURN';
export type FarmerContext = { farmerId: string; farmerAction: FarmerAction };
export type Actor = { id: string; email: string; name: string; org: string; csrf: string; grants: { locationId: string; role: Role }[] };
export type Crate = { id: string; code: string; type: string; tareKg: string | null; location: Site; custodian: Person | null;
  farmer: { id: string; name: string } | null; inFarmerCustody: boolean; stockState: StockState;
  items: { shipmentId: string }[] };
export type Case = { id: string; kind: string; note: string; resolution: string | null; resolvedAt: string | null; crateCode: string | null };
export type Shipment = {
  id: string; reference: string; originId: string; destinationId: string; driverId: string; vehicle: string; purpose: string;
  state: string; version: number; pickupAt: string | null; dispatchedAt: string | null; recipientId: string | null; plannerId: string | null;
  origin: Site; destination: Site; driver: Person; recipient: Person | null;
  items: { crateId: string; active: boolean; receivedAt: string | null; crate: { code: string; type: string; stockState: StockState } }[];
  cases: Case[]; batches: { id: string; createdAt: string; _count: { items: number } }[];
};
export type Audit = { id: string; actorId: string; actorName: string | null; locationId: string; action: string; resourceId: string; detail: Record<string, unknown>; createdAt: string };
export type Overview = { locations: Site[]; drivers: Person[]; shipments: Shipment[]; crates: Crate[]; audit: Audit[]; stockReviewEnabled: boolean };
export type CrateDetail = Omit<Crate, 'items'> & {
  history: { id: string; action: string; createdAt: string; actorName: string | null; fromLocationId: string | null; toLocationId: string; shipmentId: string | null }[];
  observations: { id: string; locationId: string; capturedAt: string; createdAt: string }[];
};
export type Capture = {
  clientId: string; owner: string; site: string; shipmentId?: string; input: string; capturedAt: string;
  farmerId?: string; farmerAction?: FarmerAction; observationId?: string; crateId?: string;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CONFLICT'; message?: string; code?: string;
};
export type Attempt = { id: string; owner: string; path: string; method: 'POST' | 'PUT'; body: unknown; label: string };
type Snapshot = { id: 'active'; actor: Omit<Actor, 'csrf'>; locations: Site[]; savedAt: number };

const database = new Dexie('cratetrack-local-v1') as Dexie & {
  captures: EntityTable<Capture, 'clientId'>;
  snapshots: EntityTable<Snapshot, 'id'>;
  attempts: EntityTable<Attempt, 'id'>;
};
database.version(1).stores({ captures: 'clientId,owner,status', snapshots: 'id', attempts: 'id,owner' });
export const localDb = database;

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function api<T>(path: string, options: { method?: string; body?: unknown; csrf?: string; id?: string; captureActor?: string } = {}): Promise<T> {
  const headers = new Headers();
  if (options.body !== undefined) headers.set('content-type', 'application/json');
  if (options.csrf) headers.set('x-csrf-token', options.csrf);
  if (options.id) headers.set('idempotency-key', options.id);
  if (options.captureActor) headers.set('x-capture-actor', options.captureActor);
  const response = await fetch('/api/v1' + path, { method: options.method ?? 'GET', credentials: 'same-origin', cache: 'no-store',
    headers, body: options.body === undefined ? undefined : JSON.stringify(options.body), signal: AbortSignal.timeout(12000) });
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    const message = Array.isArray(data?.message) ? data.message.join('. ') : data?.message || 'Server unavailable. Check the connection and retry.';
    throw new ApiError(response.ok ? 502 : response.status, message);
  }
  return data as T;
}

export function allowed(actor: Actor, site: string, roles: Role[]) {
  return actor.grants.some(grant => grant.locationId === site && roles.includes(grant.role));
}
export const registerRoles: Role[] = ['ADMIN', 'OPERATIONS', 'ORIGIN'];
export const writeRoles: Role[] = [...registerRoles, 'FIELD_SUPERVISOR'];
export const receiveRoles: Role[] = ['ADMIN', 'OPERATIONS', 'RECEIVER', 'FIELD_SUPERVISOR'];
export const scanRoles: Role[] = ['ADMIN', 'OPERATIONS', 'ORIGIN', 'RECEIVER', 'DRIVER', 'FIELD_SUPERVISOR'];
export const titleCase = (value: string) => value.replaceAll('_', ' ').toLowerCase().replace(/^./, x => x.toUpperCase());
export const timeText = (value: string) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
