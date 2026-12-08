import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { FarmerAction, Prisma } from '@prisma/client';
import type { z } from 'zod';
import { requireSite, type Actor } from './access';
import type { farmerCaseSchema, farmerSchema } from './contracts';
import { db } from './db';

type Tx = Prisma.TransactionClient;
const sites = (actor: Actor) => actor.grants.filter(grant => grant.role === 'FIELD_SUPERVISOR').map(grant => grant.locationId);
const scope = (actor: Actor) => ({ organizationId: actor.org, supervisorId: actor.id, siteId: { in: sites(actor) } });
const caseCount = (cases: { id: string; crateCode: string | null; kind: string }[], kind: string) =>
  new Set(cases.filter(item => item.kind === kind).map(item => item.crateCode ?? item.id)).size;

export async function requireFarmer(tx: Tx, actor: Actor, id: string) {
  const farmer = await tx.farmer.findFirst({ where: { ...scope(actor), id } });
  if (!farmer) throw new NotFoundException('Farmer unavailable');
  return farmer;
}

export async function listFarmers(actor: Actor) {
  const list = await db.farmer.findMany({ where: scope(actor), orderBy: { name: 'asc' }, select: {
    id: true, name: true, active: true, siteId: true, site: { select: { name: true } },
    _count: { select: { allocations: true, cases: true } },
    allocations: { where: { returnedEventId: null }, select: { id: true } },
    cases: { select: { id: true, crateCode: true, kind: true } },
  } });
  const latest = await db.farmerEvent.groupBy({ by: ['farmerId', 'action'], where: { organizationId: actor.org, farmerId: { in: list.map(f => f.id) } },
    _max: { createdAt: true } });
  return list.map(({ _count, allocations, cases, ...farmer }) => ({
    ...farmer, issued: _count.allocations, returned: _count.allocations - allocations.length,
    outstanding: allocations.length, openExceptions: _count.cases,
    missing: caseCount(cases, 'MISSING'), damaged: caseCount(cases, 'DAMAGED'), disputed: caseCount(cases, 'DISPUTED'),
    lastIssue: latest.find(e => e.farmerId === farmer.id && e.action === 'ISSUE')?._max.createdAt ?? null,
    lastReturn: latest.find(e => e.farmerId === farmer.id && e.action === 'RETURN')?._max.createdAt ?? null,
  }));
}

export async function farmerDetail(actor: Actor, id: string) {
  const farmer = await requireFarmer(db, actor, id);
  const [allocations, events, cases, supervisor] = await Promise.all([
    db.farmerAllocation.findMany({ where: { organizationId: actor.org, farmerId: id },
      select: { id: true, crate: { select: { id: true, code: true, stockState: true } },
        issuedEvent: { select: { id: true, createdAt: true } },
        returnedEvent: { select: { id: true, createdAt: true } } }, orderBy: { issuedEvent: { createdAt: 'desc' } } }),
    db.farmerEvent.findMany({ where: { organizationId: actor.org, farmerId: id }, orderBy: { createdAt: 'desc' },
      select: { id: true, action: true, createdAt: true, supervisorId: true, _count: { select: { issued: true, returned: true } } } }),
    db.farmerCase.findMany({ where: { organizationId: actor.org, farmerId: id }, orderBy: { createdAt: 'desc' } }),
    db.user.findUnique({ where: { id: farmer.supervisorId }, select: { displayName: true } }),
  ]);
  return { ...farmer, allocations, events, cases, supervisor: supervisor?.displayName ?? 'Unknown supervisor' };
}

async function audit(tx: Tx, actor: Actor, site: string, action: string, resourceId: string, detail: Prisma.InputJsonObject) {
  await tx.audit.create({ data: { organizationId: actor.org, actorId: actor.id, locationId: site, action, resourceId, detail } });
}

export async function registerFarmer(tx: Tx, actor: Actor, input: z.infer<typeof farmerSchema>) {
  requireSite(actor, input.site, ['FIELD_SUPERVISOR']);
  const farmer = await tx.farmer.create({ data: { organizationId: actor.org, siteId: input.site,
    supervisorId: actor.id, name: input.name, contact: input.contact || null } });
  await audit(tx, actor, farmer.siteId, 'FARMER_REGISTERED', farmer.id, {});
  return { id: farmer.id };
}

export async function updateFarmerStatus(tx: Tx, actor: Actor, id: string, active: boolean) {
  const farmer = await requireFarmer(tx, actor, id);
  if (!active && await tx.farmerAllocation.count({ where: { farmerId: id, returnedEventId: null } })) {
    throw new ConflictException('Receive all outstanding crates before deactivating this farmer');
  }
  await tx.farmer.update({ where: { id }, data: { active } });
  await audit(tx, actor, farmer.siteId, 'FARMER_STATUS_UPDATED', id, { active });
  return { id };
}

type Farmer = Awaited<ReturnType<typeof requireFarmer>>;
export function eligibleCrate(actor: Actor, farmer: Farmer, action: FarmerAction): Prisma.CrateWhereInput {
  const common = { organizationId: actor.org, locationId: farmer.siteId, items: { none: { active: true } } };
  return action === 'ISSUE' ? { ...common, farmerId: null, custodianId: actor.id, stockState: 'EMPTY' }
    : { ...common, farmerId: farmer.id, allocations: { some: { farmerId: farmer.id, returnedEventId: null } } };
}

export async function confirmFarmerEvent(tx: Tx, actor: Actor, id: string, action: FarmerAction, input: string[]) {
  const farmer = await requireFarmer(tx, actor, id);
  if (!farmer.active) throw new ConflictException('This farmer is inactive');
  const ids = [...new Set(input)].sort();
  const observations = await tx.observation.findMany({ where: { id: { in: ids }, organizationId: actor.org,
    actorId: actor.id, locationId: farmer.siteId, farmerId: id, farmerAction: action, crateId: { not: null } },
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }] });
  if (observations.length !== ids.length) throw new ConflictException('Each crate needs an accepted scan for this farmer and action');
  const scans = new Map<string, typeof observations[number]>();
  for (const observation of observations) if (observation.crateId && !scans.has(observation.crateId)) scans.set(observation.crateId, observation);
  const crateIds = [...scans.keys()].sort();
  const crates = await tx.crate.findMany({ where: { ...eligibleCrate(actor, farmer, action), id: { in: crateIds } }, orderBy: { id: 'asc' } });
  if (crates.length !== crateIds.length) throw new ConflictException('A scanned crate is no longer eligible for this farmer');
  const event = await tx.farmerEvent.create({ data: { organizationId: actor.org, farmerId: id,
    supervisorId: actor.id, siteId: farmer.siteId, action } });
  for (const crate of crates) {
    const scan = scans.get(crate.id)!;
    if (action === 'ISSUE') {
      await tx.crate.update({ where: { id: crate.id }, data: { farmerId: id, custodianId: null } });
      await tx.farmerAllocation.create({ data: { organizationId: actor.org, farmerId: id, crateId: crate.id,
        issuedEventId: event.id, issuedScanId: scan.id } });
    } else {
      const allocation = await tx.farmerAllocation.findFirst({ where: { organizationId: actor.org, farmerId: id,
        crateId: crate.id, returnedEventId: null }, include: { issuedEvent: { select: { createdAt: true } } } });
      if (!allocation || scan.createdAt < allocation.issuedEvent.createdAt) throw new ConflictException('Scan again against the current allocation');
      await tx.farmerAllocation.update({ where: { id: allocation.id }, data: { returnedEventId: event.id, returnedScanId: scan.id } });
      await tx.crate.update({ where: { id: crate.id }, data: { farmerId: null, custodianId: actor.id, stockState: 'FILLED' } });
    }
    await tx.movement.create({ data: { organizationId: actor.org, crateId: crate.id, actorId: actor.id, farmerEventId: event.id,
      action: action === 'ISSUE' ? 'FARMER_ISSUED' : 'FARMER_RETURNED', fromLocationId: crate.locationId, toLocationId: farmer.siteId,
      fromCustodianId: crate.custodianId, fromFarmerId: crate.farmerId, toFarmerId: action === 'ISSUE' ? id : null,
      toCustodianId: action === 'RETURN' ? actor.id : null, stockState: action === 'ISSUE' ? 'EMPTY' : 'FILLED' } });
  }
  await audit(tx, actor, farmer.siteId, action === 'ISSUE' ? 'FARMER_ISSUED' : 'FARMER_RETURNED', event.id,
    { farmerId: id, crateIds });
  return { id: event.id, count: crates.length };
}

export async function reportFarmerCase(tx: Tx, actor: Actor, id: string, input: z.infer<typeof farmerCaseSchema>) {
  const farmer = await requireFarmer(tx, actor, id);
  if (input.kind === 'MISSING' && (!input.crateCode || !await tx.farmerAllocation.findFirst({
    where: { organizationId: actor.org, farmerId: id, returnedEventId: null, crate: { code: input.crateCode } },
  }))) throw new BadRequestException('Missing cases must name a crate outstanding with this farmer');
  const item = await tx.farmerCase.create({ data: { ...input, organizationId: actor.org, actorId: actor.id, farmerId: id } });
  await audit(tx, actor, farmer.siteId, 'FARMER_CASE_REPORTED', item.id, { farmerId: id, kind: item.kind });
  return { id: item.id };
}
