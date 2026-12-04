import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { z } from 'zod';
import { can, digest, requireSite, roles, type Actor } from './access';
import { type caseSchema, type draftSchema, type manifestSchema, type registerSchema, type scanSchema } from './contracts';
import { db } from './db';

type Tx = Prisma.TransactionClient;
const siteView = { id: true, name: true, kind: true } as const;
const personView = { id: true, displayName: true } as const;
const crateInclude = { location: { select: siteView }, custodian: { select: personView } } satisfies Prisma.CrateInclude;
const shipmentView = {
  id: true, reference: true, originId: true, destinationId: true, driverId: true, vehicle: true, purpose: true, state: true,
  version: true, createdAt: true, dispatchedAt: true, pickupAt: true, reconciledAt: true,
  origin: { select: siteView }, destination: { select: siteView }, driver: { select: personView },
  items: { select: { crateId: true, active: true, receivedAt: true, crate: { select: { code: true, type: true } } } },
  cases: { orderBy: { createdAt: 'desc' } }, batches: { orderBy: { createdAt: 'desc' }, include: { _count: { select: { items: true } } } },
} satisfies Prisma.ShipmentSelect;
type Shipment = Prisma.ShipmentGetPayload<{ select: typeof shipmentView }>;
const items = (ids: string[]) => [...new Set(ids)].sort();
const visibleSites = (actor: Actor) => actor.grants.filter(g => g.role !== 'DRIVER').map(g => g.locationId);
const driverSites = (actor: Actor) => actor.grants.filter(g => g.role === 'DRIVER').map(g => g.locationId);
const versionCheck = (shipment: Shipment, version: number) => {
  if (shipment.version !== version) throw new ConflictException('Shipment changed. Refresh and review before confirming.');
};

async function audit(tx: Tx, actor: Actor, site: string, action: string, resourceId: string, detail: Prisma.InputJsonValue) {
  await tx.audit.create({ data: { organizationId: actor.org, actorId: actor.id, locationId: site, action, resourceId, detail } });
}

function shipmentScope(actor: Actor): Prisma.ShipmentWhereInput {
  const common = visibleSites(actor);
  const driver = driverSites(actor);
  return { organizationId: actor.org, OR: [
    { originId: { in: common } }, { destinationId: { in: common } },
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
    db.crate.findMany({ where: { organizationId: actor.org, locationId: { in: sites } }, include: {
      ...crateInclude, items: { where: { active: true }, select: { shipmentId: true } },
    }, orderBy: { code: 'asc' }, take: 500 }),
    db.audit.findMany({ where: { organizationId: actor.org, locationId: { in: actor.grants.filter(g => roles.audit.some(role => role === g.role)).map(g => g.locationId) } },
      orderBy: { createdAt: 'desc' }, take: 100 }),
  ]);
  return { locations, drivers, shipments: shipments.map(s => shipmentForRead(actor, s)), crates: crates.map(({ token, ...crate }) => crate), audit: recent };
}

export async function destinations(actor: Actor, origin: string) {
  requireSite(actor, origin, roles.dispatch);
  return db.location.findMany({ where: { organizationId: actor.org, id: { not: origin } }, select: siteView, orderBy: { name: 'asc' } });
}

export async function getCrate(actor: Actor, id: string) {
  const scoped = { organizationId: actor.org, id, locationId: { in: visibleSites(actor) } };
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
  const { token, ...detail } = crate;
  return { ...detail, history, observations };
}

export async function label(actor: Actor, id: string) {
  const crate = await db.crate.findFirst({ where: { organizationId: actor.org, id, locationId: { in: visibleSites(actor) } } });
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
  const shipment = await tx.shipment.create({ data: { organizationId: actor.org,
    reference: input.reference, originId: input.origin, destinationId: input.destination, driverId: input.driver, vehicle: input.vehicle, purpose: input.purpose } });
  await audit(tx, actor, input.origin, 'SHIPMENT_CREATED', shipment.id, { reference: shipment.reference });
  return { id: shipment.id };
}

async function inOrigin(tx: Tx, actor: Actor, shipment: Shipment, ids: string[]) {
  const crates = await tx.crate.findMany({ where: { id: { in: ids }, organizationId: actor.org,
    locationId: shipment.originId, items: { none: { active: true } } } });
  if (crates.length !== ids.length) throw new ConflictException('Only available crates at the shipment origin may be assigned');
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
  await tx.shipment.update({ where: { id: shipment.id }, data: { state: 'DISPATCHED', dispatchedAt: new Date(), version: { increment: 1 } } });
  await tx.shipmentItem.updateMany({ where: { shipmentId: shipment.id }, data: { active: true } });
  await tx.crate.updateMany({ where: { id: { in: ids } }, data: { custodianId: shipment.driverId } });
  await tx.movement.createMany({ data: crates.map(crate => ({
    organizationId: actor.org, crateId: crate.id, shipmentId: shipment.id, actorId: actor.id, action: 'DISPATCHED',
    fromLocationId: crate.locationId, toLocationId: crate.locationId, fromCustodianId: crate.custodianId, toCustodianId: shipment.driverId,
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
  await tx.crate.updateMany({ where: { id: { in: ids } }, data: { locationId: shipment.destinationId, custodianId: actor.id } });
  await tx.movement.createMany({ data: crates.map(crate => ({
    organizationId: actor.org, crateId: crate.id, shipmentId: shipment.id, actorId: actor.id, action: 'RECEIVED',
    fromLocationId: crate.locationId, toLocationId: shipment.destinationId, fromCustodianId: crate.custodianId, toCustodianId: actor.id,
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
  const shipment = input.shipmentId ? await getShipment(db, actor, input.shipmentId) : undefined;
  if (shipment && ![shipment.originId, shipment.destinationId].includes(input.site)) throw new ForbiddenException('Scan site outside shipment');
  const driverOnly = !can(actor, input.site);
  if (driverOnly) {
    if (!shipment) throw new ForbiddenException('Driver scans require an assignment');
    requireDriver(actor, shipment, input.site);
  }
  const text = input.input;
  const lookup = text.startsWith('ct:v1:') ? { token: text.slice(6) } : { code: text.toUpperCase() };
  const crate = await db.crate.findFirst({ where: { organizationId: actor.org, ...lookup,
    OR: [{ locationId: input.site, id: driverOnly ? { in: [] } : undefined },
      { items: { some: { shipmentId: shipment?.id ?? '', crate: { organizationId: actor.org } } } }],
  }, include: crateInclude });
  const key = { organizationId: actor.org, actorId: actor.id, clientId: input.clientId };
  const signature = digest(JSON.stringify([text, input.site, input.shipmentId ?? null, input.capturedAt]));
  const observation = await db.observation.upsert({ where: { organizationId_actorId_clientId: key }, update: {},
    create: { ...key, inputDigest: signature, locationId: input.site, crateId: crate?.id, shipmentId: shipment?.id, capturedAt: new Date(input.capturedAt) },
  });
  if (observation.inputDigest !== signature) throw new ConflictException('Scan identifier was reused for a different observation');
  return { status: 'ACCEPTED', id: observation.id, crate: crate && observation.crateId === crate.id
    ? { id: crate.id, code: crate.code, type: crate.type, location: crate.location, custodian: crate.custodian }
    : null };
}
