import { hashPassword } from './access';
import { db } from './db';
import type { Role } from '@prisma/client';

const org = '00000000-0000-4000-8000-000000000001';
const warehouse = '00000000-0000-4000-8000-000000000011';
const farm = '00000000-0000-4000-8000-000000000012';
const other = '00000000-0000-4000-8000-000000000013';

async function seed() {
  const password = process.env.CRATETRACK_DEMO_PASSWORD;
  if (!password || !process.env.CRATETRACK_LOCAL_DEMO) throw new Error('Seeding requires explicit local demo configuration');
  await db.organization.upsert({ where: { id: org }, update: {}, create: { id: org, name: 'FarmMate · DEMO ONLY' } });
  for (const [id, name, kind] of [[warehouse, 'Cedar Warehouse', 'Warehouse'], [farm, 'Willow Farm', 'Farm'], [other, 'Birch Field Station', 'Farm']]) {
    await db.location.upsert({ where: { id }, update: {}, create: { id, name, kind, organizationId: org } });
  }
  const accounts: { email: string; displayName: string; grants: [Role, string][] }[] = [
    { email: 'admin@example.test', displayName: 'Demo Administrator', grants: [['ADMIN', warehouse], ['ADMIN', farm], ['ADMIN', other]] },
    { email: 'warehouse@example.test', displayName: 'Demo Warehouse Officer', grants: [['ORIGIN', warehouse]] },
    { email: 'receiver@example.test', displayName: 'Demo Farm Receiver', grants: [['RECEIVER', farm]] },
    { email: 'supervisor@example.test', displayName: 'Demo Field Supervisor', grants: [['FIELD_SUPERVISOR', farm]] },
    { email: 'supervisor-alt@example.test', displayName: 'Demo Field Supervisor 002', grants: [['FIELD_SUPERVISOR', farm]] },
    { email: 'shop-receiver@example.test', displayName: 'Demo Shop Receiver', grants: [['RECEIVER', warehouse]] },
    { email: 'driver@example.test', displayName: 'Demo Driver 001', grants: [['DRIVER', warehouse], ['DRIVER', farm]] },
    { email: 'driver-alt@example.test', displayName: 'Demo Driver 002', grants: [['DRIVER', warehouse], ['DRIVER', farm]] },
    { email: 'auditor@example.test', displayName: 'Demo Auditor', grants: [['AUDITOR', warehouse], ['AUDITOR', farm]] },
  ];
  const passwordHash = await hashPassword(password);
  for (const { email, displayName, grants } of accounts) {
    const user = await db.user.upsert({ where: { email }, update: {}, create: { organizationId: org, email, displayName, passwordHash } });
    for (const [role, locationId] of grants) {
      await db.grant.upsert({ where: { userId_locationId_role: { userId: user.id, locationId, role } },
        create: { organizationId: org, userId: user.id, locationId, role }, update: {} });
    }
  }
  const supervisor = await db.user.findUniqueOrThrow({ where: { email: 'supervisor@example.test' } });
  for (const [id, name] of [['00000000-0000-4000-8000-000000000021', 'Demo Farmer A'], ['00000000-0000-4000-8000-000000000022', 'Demo Farmer B']]) {
    await db.farmer.upsert({ where: { id }, update: {}, create: {
      id, name, organizationId: org, siteId: farm, supervisorId: supervisor.id,
    } });
  }
  const actor = await db.user.findUniqueOrThrow({ where: { email: 'warehouse@example.test' } });
  const driver = await db.user.findUniqueOrThrow({ where: { email: 'driver@example.test' } });
  if (!await db.shipment.findUnique({ where: { organizationId_reference: { organizationId: org, reference: 'SH-DEMO-100' } } })) {
    await db.$transaction(async tx => {
      const shipment = await tx.shipment.create({ data: { organizationId: org, reference: 'SH-DEMO-100', originId: warehouse,
        destinationId: farm, driverId: driver.id, vehicle: 'DEMO-VAN-01', purpose: 'DISTRIBUTION' } });
      for (let i = 1; i <= 12; i++) {
        const code = 'CT-DEMO-' + String(i).padStart(3, '0');
        const crate = await tx.crate.create({ data: { organizationId: org, code, type: 'Vented produce crate', tareKg: 1.45, locationId: warehouse, custodianId: actor.id } });
        await tx.movement.create({ data: { organizationId: org, crateId: crate.id, actorId: actor.id, action: 'REGISTERED', toLocationId: warehouse, toCustodianId: actor.id } });
        if (i <= 6) await tx.shipmentItem.create({ data: { organizationId: org, shipmentId: shipment.id, crateId: crate.id } });
      }
    });
  }
}

seed().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => db.$disconnect());
