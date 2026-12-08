import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';

export const id = z.uuid();
export const code = z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9-]{2,31}$/);
const short = z.string().trim().min(1).max(80);
const note = z.string().trim().min(3).max(1000);
export const loginSchema = z.strictObject({ email: z.email().max(160).transform(v => v.toLowerCase()), password: z.string().min(1).max(128) });
export const registerSchema = z.strictObject({ code, site: id, type: short, tareKg: z.number().min(0).max(9999).nullable() });
export const draftSchema = z.strictObject({ reference: code, origin: id, destination: id, driver: id, vehicle: short, recipient: id.optional(),
  purpose: z.enum(['DISTRIBUTION', 'TRANSFER', 'RETURN']) });
export const crateSelection = z.array(id).min(1).max(250);
export const manifestSchema = z.strictObject({ version: z.number().int().nonnegative(), crates: crateSelection });
export const versionSchema = z.strictObject({ version: z.number().int().nonnegative() });
export const driverSchema = z.strictObject({ version: z.number().int().nonnegative(), driver: id });
export const scanSchema = z.strictObject({
  clientId: id, site: id, shipmentId: id.optional(), input: z.string().trim().min(1).max(100),
  farmerId: id.optional(), farmerAction: z.enum(['ISSUE', 'RETURN']).optional(),
  capturedAt: z.iso.datetime(),
}).refine(value => Boolean(value.farmerId) === Boolean(value.farmerAction) && !(value.farmerId && value.shipmentId),
  'Choose one scan context and include the farmer action for a farmer scan');
export const eventBatchSchema = z.strictObject({ events: z.array(scanSchema).min(1).max(25) });
export const caseSchema = z.strictObject({
  kind: z.enum(['MISSING', 'UNEXPECTED', 'DAMAGED', 'DISPUTED', 'DRIVER_SUBSTITUTION']),
  site: id, crateCode: code.optional(), note,
});
export const resolveSchema = z.strictObject({ note });
export const farmerSchema = z.strictObject({ site: id, name: short, contact: z.string().trim().max(48).optional() });
export const farmerStatusSchema = z.strictObject({ active: z.boolean() });
export const farmerConfirmationSchema = z.strictObject({ scans: z.array(id).min(1).max(250) });
export const farmerCaseSchema = z.strictObject({
  kind: z.enum(['MISSING', 'UNEXPECTED', 'DAMAGED', 'DISPUTED']), crateCode: code.optional(), evidence: note,
});

export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new BadRequestException(result.error.issues.map(issue => (issue.path.join('.') || 'request') + ': ' + issue.message));
  }
  return result.data;
}
