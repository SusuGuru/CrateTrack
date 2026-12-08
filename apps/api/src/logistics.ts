import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { z } from 'zod';
import { can, digest, requireSite, roles, type Actor } from './access';
import { type caseSchema, type draftSchema, type manifestSchema, type registerSchema, type scanSchema } from './contracts';
import { db } from './db';
import { eligibleCrate, requireFarmer } from './farmers';

type Tx = Prisma.TransactionClient;
const siteView = { id: true, name: true, kind: true } as const;
const personView = { id: true, displayName: true } as const;
const crateInclude = { location: { select: siteView }, custodian: { select: personView },
  farmer: { select: { id: true, name: true, supervisorId: true } } } satisfies Prisma.CrateInclude;
const shipmentView = {
  id: true, reference: true, originId: true, destinationId: true, driverId: true, recipientId: true, plannerId: true, vehicle: true, purpose: true, state: true,
  version: true, createdAt: true, dispatchedAt: true, pickupAt: true, reconciledAt: true,
  origin: { select: siteView }, destination: { select: siteView }, driver: { select: personView }, recipient: { select: personView },
  items: { select: { crateId: true, active: true, receivedAt: true, crate: { select: { code: true, type: true, stockState: true } } } },
  cases: { orderBy: { createdAt: 'desc' } }, batches: { orderBy: { createdAt: 'desc' }, include: { _count: { select: { items: true } } } },
} satisfies Prisma.ShipmentSelect;
type Shipment = Prisma.ShipmentGetPayload<{ select: typeof shipmentView }>;
const items = (ids: string[]) => [...new Set(ids)].sort();
const visibleSites = (actor: Actor) => actor.grants.filter(g => g.role !== 'DRIVER').map(g => g.locationId);
const driverSites = (actor: Actor) => actor.grants.filter(g => g.role === 'DRIVER').map(g => g.locationId);
const fieldSites = (actor: Actor) => actor.grants.filter(g => g.role === 'FIELD_SUPERVISOR').map(g => g.locationId);
const standardSites = (actor: Actor) => actor.grants.filter(g => !['DRIVER', 'FIELD_SUPERVISOR'].includes(g.role)).map(g => g.locationId);
const shop = (kind: string) => /^(shop|warehouse)$/i.test(kind);
const stockReviewEnabled = () => process.env.CRATETRACK_ENABLE_STOCK_REVIEW === '1';
const stockReviewRoles = ['ADMIN', 'OPERATIONS'] as typeof roles.resolve;

function crateScope(actor: Actor): Prisma.CrateWhereInput {
  const standard = standardSites(actor);
  const field = fieldSites(actor);
  return { organizationId: actor.org, OR: [{ locationId: { in: standard } },
    { locationId: { in: field }, OR: [{ custodianId: actor.id }, { farmer: { supervisorId: actor.id } }] }] };
}

function crateForRead<T extends { token: string; farmerId: string | null; farmer: { id: string; name: string; supervisorId: string } | null }>(actor: Actor, value: T) {
  const { token, farmerId, farmer, ...crate } = value;
  return { ...crate, inFarmerCustody: farmerId !== null,
    farmer: farmer?.supervisorId === actor.id ? { id: farmer.id, name: farmer.name } : null };
}
const versionCheck = (shipment: Shipment, version: number) => {
  if (shipment.version !== version) throw new ConflictException('Shipment changed. Refresh and review before confirming.');
};

async function audit(tx: Tx, actor: Actor, site: string, action: string, resourceId: string, detail: Prisma.InputJsonValue) {
  await tx.audit.create({ data: { organizationId: actor.org, actorId: actor.id, locationId: site, action, resourceId, detail } });
}

function shipmentScope(actor: Actor): Prisma.ShipmentWhereInput {
  const common = standardSites(actor);
  const field = fieldSites(actor);
  const driver = driverSites(actor);
  return { organizationId: actor.org, OR: [
    { originId: { in: common } }, { destinationId: { in: common } },
    { originId: { in: field }, plannerId: actor.id },
    { destinationId: { in: field }, recipientId: actor.id, state: { not: 'DRAFT' } },
    { driverId: actor.id, state: { notIn: ['DRAFT', 'RECONCILED'] }, OR: [{ originId: { in: driver } }, { destinationId: { in: driver } }] },
  ] };
}

export async function getShipment(tx: Tx, actor: Actor, id: string) {
  const shipment = await tx.shipment.findFirst({ where: { ...shipmentScope(actor), id }, select: shipmentView });
  if (!shipment) throw new NotFoundException('Shipment unavailable');
  return shipment;
}

function shipmentForRead(actor: Actor, shipment: Shipment) {
  if (can(actor, shipment.originId) || can(actor, shipment.destinationId)) return shipment;
  return { ...shipment, cases: [], batches: [] };
}

export async function overview(actor: Actor) {
  const sites = visibleSites(actor);
  const [locations, drivers, shipments, crates, recent] = await Promise.all([
    db.location.findMany({ where: { organizationId: actor.org, id: { in: [...sites, ...driverSites(actor)] } }, select: siteView, orderBy: { name: 'asc' } }),
    actor.grants.some(g => roles.dispatch.some(role => role === g.role))
      ? db.user.findMany({ where: { organizationId: actor.org, active: true, grants: { some: { role: 'DRIVER', locationId: { in: sites } } } }, select: personView })
      : Promise.resolve([]),
    db.shipment.findMany({ where: shipmentScope(actor), select: shipmentView, orderBy: { createdAt: 'desc' }, take: 50 }),
    db.crate.findMany({ where: crateScope(actor), include: {
      ...crateInclude, items: { where: { active: true }, select: { shipmentId: true } },
    }, orderBy: { code: 'asc' }, take: 500 }),
    db.audit.findMany({ where: { organizationId: actor.org, locationId: { in: actor.grants.filter(g => roles.audit.some(role => role === g.role)).map(g => g.locationId) } },
      orderBy: { createdAt: 'desc' }, take: 100 }),
  ]);
  const names = await actorNames(actor, recent.map(event => event.actorId));
  return { locations, drivers, shipments: shipments.map(s => shipmentForRead(actor, s)), crates: crates.map(crate => crateForRead(actor, crate)),
    audit: recent.map(event => ({ ...event, actorName: names.get(event.actorId) ?? null })), stockReviewEnabled: stockReviewEnabled() };
}

async function actorNames(actor: Actor, ids: string[]) {
  const people = await db.user.findMany({ where: { organizationId: actor.org, id: { in: [...new Set(ids)] } }, select: personView });
  return new Map(people.map(person => [person.id, person.displayName]));
}

export async function destinations(actor: Actor, origin: string) {
  requireSite(actor, origin, roles.dispatch);
  const fieldOnly = !can(actor, origin, ['ADMIN', 'OPERATIONS', 'ORIGIN']);
  const locations = await db.location.findMany({ where: { organizationId: actor.org, id: { not: origin } },
    select: { ...siteView, grants: { where: { role: 'FIELD_SUPERVISOR', user: { active: true } }, select: { user: { select: personView } } } },
    orderBy: { name: 'asc' } });
  return locations.filter(location => !fieldOnly || shop(location.kind))
    .map(({ grants, ...location }) => ({ ...location, supervisors: grants.map(grant => grant.user) }));
}

export async function getCrate(actor: Actor, id: string) {
  const scoped = { ...crateScope(actor), id };
  const crate = await db.crate.findFirst({ where: scoped, include: crateInclude });
  if (!crate) throw new NotFoundException('Crate unavailable');
  const history = await db.movement.findMany({
    where: { organizationId: actor.org, crateId: id, OR: [{ fromLocationId: { in: visibleSites(actor) } }, { toLocationId: { in: visibleSites(actor) } }] },
    orderBy: { createdAt: 'desc' }, take: 100,
  });
  const observations = await db.observation.findMany({
    where: { organizationId: actor.org, crateId: id, locationId: { in: visibleSites(actor) } },
    select: { id: true, locationId: true, capturedAt: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: 100,
  });
  const detail = crateForRead(actor, crate);
  const names = await actorNames(actor, history.map(event => event.actorId));
  return { ...detail, history: history.map(event => ({ ...event, actorName: names.get(event.actorId) ?? null })), observations };
}

export async function label(actor: Actor, id: string) {
  const crate = await db.crate.findFirst({ where: { ...crateScope(actor), id } });
  if (!crate) throw new NotFoundException('Crate unavailable');
  requireSite(actor, crate.locationId, roles.register);
  return { code: crate.code, payload: 'ct:v1:' + crate.token };
}

export async function command(actor: Actor, key: string, action: string, input: unknown, work: (tx: Tx) => Promise<Prisma.InputJsonObject>) {
  const hash = digest(JSON.stringify([action, input]));
  const where = { organizationId_actorId_key: { organizationId: actor.org, actorId: actor.id, key } };
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await db.$transaction(async tx => {
        const record = await tx.command.findUnique({ where });
        if (record) {
          if (record.fingerprint !== hash) throw new ConflictException('Command key already used for different input');
          return record.response;
        }
        const result = await work(tx);
        await tx.command.create({ data: { organizationId: actor.org, actorId: actor.id, key, fingerprint: hash, response: result } });
        return result;
      }, { isolationLevel: 'Serializable' });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || !['P2034', 'P2002'].includes(error.code)) throw error;
      if (attempt === 2) throw new ConflictException('Record already exists or changed. Refresh and try again.');
    }
  }
  throw new ConflictException();
}

export async function register(tx: Tx, actor: Actor, input: z.infer<typeof registerSchema>) {
  requireSite(actor, input.site, roles.register);
  const crate = await tx.crate.create({ data: { organizationId: actor.org, code: input.code, type: input.type,
    tareKg: input.tareKg, locationId: input.site, custodianId: actor.id } });
  await tx.movement.create({ data: { organizationId: actor.org, crateId: crate.id, actorId: actor.id, action: 'REGISTERED',
    toLocationId: input.site, toCustodianId: actor.id } });
  await audit(tx, actor, input.site, 'CRATE_REGISTERED', crate.id, { code: crate.code });
  return { id: crate.id, code: crate.code };
}

export async function draft(tx: Tx, actor: Actor, input: z.infer<typeof draftSchema>) {
  requireSite(actor, input.origin, roles.dispatch);
  const [target, driver] = await Promise.all([
    tx.location.findFirst({ where: { id: input.destination, organizationId: actor.org } }),
    tx.user.findFirst({ where: { id: input.driver, organizationId: actor.org, active: true,
      grants: { some: { role: 'DRIVER', locationId: input.origin } } }, select: { id: true } }),
  ]);
  if (!target || input.origin === input.destination || !driver) throw new BadRequestException('Choose a different destination and an eligible linked driver');
  if (!can(actor, input.origin, ['ADMIN', 'OPERATIONS', 'ORIGIN']) &&
    (input.purpose !== 'RETURN' || !shop(target.kind) || input.recipient)) {
    throw new BadRequestException('Field supervisors create return shipments to a shop or warehouse');
  }
  if (input.recipient && !await eligibleRecipient(tx, actor.org, input.destination, input.recipient)) {
    throw new BadRequestException('Choose an active field supervisor assigned to the destination');
  }
  const shipment = await tx.shipment.create({ data: { organizationId: actor.org,
    reference: input.reference, originId: input.origin, destinationId: input.destination, driverId: input.driver,
    plannerId: actor.id, recipientId: input.recipient, vehicle: input.vehicle, purpose: input.purpose } });
  await audit(tx, actor, input.origin, 'SHIPMENT_CREATED', shipment.id, { reference: shipment.reference });
  return { id: shipment.id };
}

function eligibleRecipient(tx: Tx, org: string, site: string, id: string) {
  return tx.user.findFirst({ where: { id, organizationId: org, active: true, grants: { some: { role: 'FIELD_SUPERVISOR', locationId: site } } },
    select: { id: true } });
}

export function requireReceiptActor(actor: Actor, shipment: Shipment, allowed = roles.receive) {
  requireSite(actor, shipment.destinationId, allowed);
  if ((shipment.recipientId && shipment.recipientId !== actor.id) ||
    (!shipment.recipientId && !can(actor, shipment.destinationId, ['ADMIN', 'OPERATIONS', 'RECEIVER']))) {
    throw new ForbiddenException('Only the assigned recipient may confirm this shipment');
  }
}

async function inOrigin(tx: Tx, actor: Actor, shipment: Shipment, ids: string[]) {
  const fieldOnly = !can(actor, shipment.originId, ['ADMIN', 'OPERATIONS', 'ORIGIN']);
  const crates = await tx.crate.findMany({ where: { id: { in: ids }, organizationId: actor.org,
    locationId: shipment.originId, farmerId: null, items: { none: { active: true } },
    stockState: fieldOnly ? 'FILLED' : { in: ['EMPTY', 'FILLED'] }, ...(fieldOnly ? { custodianId: actor.id } : {}) } });
  if (crates.length !== ids.length) throw new ConflictException('Only available crates at the shipment origin may be assigned');
  if (shipment.recipientId && crates.some(crate => crate.stockState !== 'EMPTY')) {
    throw new ConflictException('A field supervisor intake shipment must contain empty crates');
  }
  if (crates.some(crate => crate.stockState === 'FILLED') && (!shop(shipment.destination.kind) || shipment.purpose !== 'RETURN')) {
    throw new ConflictException('Use a return shipment to a shop or warehouse for filled crates');
  }
  return crates;
}

export async function changeDraftDriver(tx: Tx, actor: Actor, shipment: Shipment, version: number, driverId: string) {
  if (shipment.state !== 'DRAFT') throw new ConflictException('Record a driver substitution case after dispatch');
  versionCheck(shipment, version);
  const eligible = await tx.user.findFirst({ where: { id: driverId, organizationId: actor.org, active: true,
    grants: { some: { role: 'DRIVER', locationId: shipment.originId } } }, select: { id: true } });
  if (!eligible) throw new BadRequestException('Choose an eligible driver linked to the origin');
  await tx.shipment.update({ where: { id: shipment.id }, data: { driverId, version: { increment: 1 } } });
  await audit(tx, actor, shipment.originId, 'DRAFT_DRIVER_CHANGED', shipment.id, { prior: shipment.driverId, next: driverId });
  return { id: shipment.id };
}

export async function manifest(tx: Tx, actor: Actor, shipment: Shipment, input: z.infer<typeof manifestSchema>) {
  if (shipment.state !== 'DRAFT') throw new ConflictException('The manifest is locked after dispatch');
  versionCheck(shipment, input.version);
  const ids = items(input.crates);
  await inOrigin(tx, actor, shipment, ids);
  await tx.shipmentItem.deleteMany({ where: { shipmentId: shipment.id } });
  await tx.shipmentItem.createMany({ data: ids.map(crateId => ({ organizationId: actor.org, shipmentId: shipment.id, crateId })) });
  await tx.shipment.update({ where: { id: shipment.id }, data: { version: { increment: 1 } } });
  await audit(tx, actor, shipment.originId, 'MANIFEST_SAVED', shipment.id, { count: ids.length });
  return { count: ids.length };
}

export async function dispatch(tx: Tx, actor: Actor, shipment: Shipment, version: number) {
  if (shipment.state !== 'DRAFT' || !shipment.items.length) throw new ConflictException('Review a draft with at least one crate');
  versionCheck(shipment, version);
  const ids = shipment.items.map(item => item.crateId).sort();
  const crates = await inOrigin(tx, actor, shipment, ids);
  const driver = await tx.user.findFirst({ where: { id: shipment.driverId, organizationId: actor.org, active: true,
    grants: { some: { role: 'DRIVER', locationId: shipment.originId } } }, select: { id: true } });
  if (!driver) throw new ConflictException('Assigned driver is no longer eligible');
  if (shipment.recipientId && !await eligibleRecipient(tx, actor.org, shipment.destinationId, shipment.recipientId)) {
    throw new ConflictException('Assigned field supervisor is no longer eligible');
  }
  await tx.shipment.update({ where: { id: shipment.id }, data: { state: 'DISPATCHED', dispatchedAt: new Date(), version: { increment: 1 } } });
  await tx.shipmentItem.updateMany({ where: { shipmentId: shipment.id }, data: { active: true } });
  await tx.crate.updateMany({ where: { id: { in: ids } }, data: { custodianId: shipment.driverId } });
  await tx.movement.createMany({ data: crates.map(crate => ({
    organizationId: actor.org, crateId: crate.id, shipmentId: shipment.id, actorId: actor.id, action: 'DISPATCHED',
    fromLocationId: crate.locationId, toLocationId: crate.locationId, fromCustodianId: crate.custodianId, toCustodianId: shipment.driverId,
    stockState: crate.stockState,
  })) });
  await audit(tx, actor, shipment.originId, 'DISPATCH_CONFIRMED', shipment.id, { count: ids.length, driverId: shipment.driverId });
  return { id: shipment.id, count: ids.length };
}

export function requireDriver(actor: Actor, shipment: Shipment, site: string) {
  if (shipment.driverId !== actor.id || !can(actor, site, ['DRIVER']) ||
    ![shipment.originId, shipment.destinationId].includes(site) || ['DRAFT', 'RECONCILED'].includes(shipment.state)) {
    throw new ForbiddenException('Only the assigned driver may submit assignment evidence');
  }
}

export async function pickup(tx: Tx, actor: Actor, shipment: Shipment) {
  requireDriver(actor, shipment, shipment.originId);
  if (shipment.pickupAt) return { id: shipment.id, pickupAt: shipment.pickupAt.toISOString() };
  if (!['DISPATCHED', 'PARTIALLY_RECEIVED'].includes(shipment.state)) throw new ConflictException('Shipment is no longer in transit');
  const now = new Date();
  await tx.shipment.update({ where: { id: shipment.id }, data: { pickupAt: now } });
  await audit(tx, actor, shipment.originId, 'PICKUP_ACKNOWLEDGED', shipment.id, { evidenceOnly: true });
  return { id: shipment.id, pickupAt: now.toISOString() };
}

export async function receipt(tx: Tx, actor: Actor, shipment: Shipment, input: z.infer<typeof manifestSchema>) {
  if (!['DISPATCHED', 'PARTIALLY_RECEIVED'].includes(shipment.state)) throw new ConflictException('Shipment is not ready for receipt');
  versionCheck(shipment, input.version);
  const ids = items(input.crates);
  const active = shipment.items.filter(item => item.active && !item.receivedAt);
  if (ids.some(id => !active.some(item => item.crateId === id))) throw new ConflictException('An item is unexpected or has already been received');
  const crates = await tx.crate.findMany({ where: { id: { in: ids }, organizationId: actor.org } });
  const now = new Date();
  const batch = await tx.receiptBatch.create({ data: { organizationId: actor.org, shipmentId: shipment.id, actorId: actor.id } });
  await tx.shipmentItem.updateMany({ where: { shipmentId: shipment.id, crateId: { in: ids } }, data: { receivedAt: now, active: false, batchId: batch.id } });
  const receivedStock = (crate: typeof crates[number]) =>
    crate.stockState === 'FILLED' && shop(shipment.destination.kind) ? 'AWAITING_REVIEW' as const : crate.stockState;
  for (const crate of crates) await tx.crate.update({ where: { id: crate.id }, data: {
    locationId: shipment.destinationId, custodianId: actor.id, stockState: receivedStock(crate),
  } });
  await tx.movement.createMany({ data: crates.map(crate => ({
    organizationId: actor.org, crateId: crate.id, shipmentId: shipment.id, actorId: actor.id, action: 'RECEIVED',
    fromLocationId: crate.locationId, toLocationId: shipment.destinationId, fromCustodianId: crate.custodianId, toCustodianId: actor.id,
    stockState: receivedStock(crate),
  })) });
  const remaining = active.length - ids.length;
  await tx.shipment.update({ where: { id: shipment.id }, data: { state: remaining ? 'PARTIALLY_RECEIVED' : 'RECEIVED', version: { increment: 1 } } });
  await audit(tx, actor, shipment.destinationId, 'RECEIPT_CONFIRMED', shipment.id, { count: ids.length, remaining, batch: batch.id });
  return { id: batch.id, count: ids.length, remaining };
}

export async function reconcile(tx: Tx, actor: Actor, shipment: Shipment, version: number) {
  versionCheck(shipment, version);
  if (shipment.state !== 'RECEIVED' || shipment.items.some(i => i.active || !i.receivedAt) || shipment.cases.some(c => !c.resolvedAt)) {
    throw new ConflictException('Receive all expected crates and resolve open cases first');
  }
  await tx.shipment.update({ where: { id: shipment.id }, data: { state: 'RECONCILED', reconciledAt: new Date(), version: { increment: 1 } } });
  await audit(tx, actor, shipment.destinationId, 'SHIPMENT_RECONCILED', shipment.id, {});
  return { id: shipment.id };
}

export async function report(tx: Tx, actor: Actor, shipment: Shipment, input: z.infer<typeof caseSchema>) {
  if (shipment.state === 'RECONCILED') throw new ConflictException('This shipment is reconciled. Reopening is not available locally.');
  if (![shipment.originId, shipment.destinationId].includes(input.site)) throw new ForbiddenException('Location does not belong to this shipment');
  if (!can(actor, input.site, roles.dispatch) && !can(actor, input.site, roles.receive)) {
    requireDriver(actor, shipment, input.site);
    if (!['MISSING', 'DAMAGED', 'UNEXPECTED'].includes(input.kind)) throw new ForbiddenException('Driver cannot open this case type');
  }
  if (input.kind === 'MISSING' && !shipment.items.some(i => i.active && i.crate.code === input.crateCode)) {
    throw new BadRequestException('A missing case must reference an outstanding crate on this shipment');
  }
  const found = await tx.exceptionCase.create({ data: { organizationId: actor.org, actorId: actor.id,
    shipmentId: shipment.id, kind: input.kind, crateCode: input.crateCode, note: input.note } });
  await tx.shipment.update({ where: { id: shipment.id }, data: { version: { increment: 1 } } });
  await audit(tx, actor, input.site, 'EXCEPTION_REPORTED', found.id, { shipment: shipment.id, kind: input.kind });
  return { id: found.id };
}

export async function resolveCase(tx: Tx, actor: Actor, shipment: Shipment, caseId: string, note: string) {
  const found = shipment.cases.find(item => item.id === caseId);
  if (!found || found.resolvedAt) throw new NotFoundException('Open case unavailable');
  if (found.kind === 'MISSING' && !shipment.items.some(i => i.receivedAt && i.crate.code === found.crateCode)) {
    throw new ConflictException('Missing crate must be received before closure. Loss write-off is unavailable.');
  }
  await tx.exceptionCase.update({ where: { id: caseId }, data: { resolution: note, resolvedAt: new Date() } });
  await tx.shipment.update({ where: { id: shipment.id }, data: { version: { increment: 1 } } });
  await audit(tx, actor, shipment.destinationId, 'EXCEPTION_RESOLVED', caseId, { shipment: shipment.id });
  return { id: caseId };
}

export async function observe(actor: Actor, input: z.infer<typeof scanSchema>) {
  requireSite(actor, input.site, roles.observe);
  const farmer = input.farmerId ? await requireFarmer(db, actor, input.farmerId) : undefined;
  if (farmer && (farmer.siteId !== input.site || !farmer.active)) throw new ForbiddenException('Farmer or location is not available for this scan');
  const shipment = input.shipmentId ? await getShipment(db, actor, input.shipmentId) : undefined;
  if (shipment && ![shipment.originId, shipment.destinationId].includes(input.site)) throw new ForbiddenException('Scan site outside shipment');
  const driverOnly = !can(actor, input.site);
  if (driverOnly) {
    if (!shipment) throw new ForbiddenException('Driver scans require an assignment');
    requireDriver(actor, shipment, input.site);
  }
  const text = input.input;
  const lookup = text.startsWith('ct:v1:') ? { token: text.slice(6) } : { code: text.toUpperCase() };
  const access: Prisma.CrateWhereInput = farmer && input.farmerAction ? eligibleCrate(actor, farmer, input.farmerAction)
    : { organizationId: actor.org, OR: [{ AND: [crateScope(actor), { locationId: input.site, id: driverOnly ? { in: [] } : undefined }] },
      { farmerId: null, items: { some: { shipmentId: shipment?.id ?? '' } } }] };
  const crate = await db.crate.findFirst({ where: { ...access, ...lookup }, include: crateInclude });
  const key = { organizationId: actor.org, actorId: actor.id, clientId: input.clientId };
  const context = farmer ? [farmer.id, input.farmerAction] : [];
  const signature = digest(JSON.stringify([text, input.site, input.shipmentId ?? null, input.capturedAt, ...context]));
  const observation = await db.observation.upsert({ where: { organizationId_actorId_clientId: key }, update: {},
    create: { ...key, inputDigest: signature, locationId: input.site, crateId: crate?.id, shipmentId: shipment?.id,
      farmerId: farmer?.id, farmerAction: input.farmerAction, capturedAt: new Date(input.capturedAt) },
  });
  if (observation.inputDigest !== signature) throw new ConflictException('Scan identifier was reused for a different observation');
  return { status: 'ACCEPTED', id: observation.id, crate: crate && observation.crateId === crate.id
    ? { id: crate.id, code: crate.code, type: crate.type, location: crate.location, custodian: crate.custodian, stockState: crate.stockState }
    : null };
}

export async function stockApprovalLocation(actor: Actor, id: string) {
  if (!stockReviewEnabled()) throw new ForbiddenException('Stock approval is disabled until FarmMate confirms its review policy');
  const crate = await db.crate.findFirst({ where: { ...crateScope(actor), id }, include: { location: { select: siteView } } });
  if (!crate) throw new NotFoundException('Crate unavailable');
  requireSite(actor, crate.locationId, stockReviewRoles);
  return crate.locationId;
}

export async function approveStock(tx: Tx, actor: Actor, id: string, site: string, note: string) {
  const crate = await tx.crate.findFirst({ where: { organizationId: actor.org, id, locationId: site, farmerId: null,
    items: { none: { active: true } }, stockState: 'AWAITING_REVIEW' }, include: { location: { select: siteView } } });
  if (!crate || !shop(crate.location.kind)) throw new ConflictException('Crate is not awaiting stock review at this shop');
  await tx.crate.update({ where: { id }, data: { stockState: 'APPROVED' } });
  await audit(tx, actor, site, 'STOCK_APPROVED', id, { note, stockState: 'APPROVED' });
  return { id };
}
