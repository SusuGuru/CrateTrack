import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import type { Grant, Role } from '@prisma/client';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { Request, Response } from 'express';
import { db, guidedDemo } from './db';

const derive = promisify(scrypt);
const secure = process.env.CRATETRACK_SECURE_COOKIE === '1';
const cookie = guidedDemo ? 'cratetrack_guided_local' : secure ? '__Host-cratetrack' : 'cratetrack_local';
const cookieOptions = { httpOnly: true, secure, sameSite: 'lax' as const, path: '/' };
const idleMs = 30 * 60_000;
export const webOrigin = process.env.CRATETRACK_ORIGIN || 'http://localhost:3000';
const attempts = new Map<string, { count: number; expires: number }>();
export const digest = (text: string) => createHash('sha256').update(text).digest('hex');
const csrf = (token: string) => digest('csrf:' + token);

export function rateLimited(key: string) {
  const now = Date.now();
  if (attempts.size >= 2_000) {
    for (const [id, entry] of attempts) if (entry.expires < now) attempts.delete(id);
    if (attempts.size >= 2_000 && !attempts.has(key)) return true;
  }
  const entry = attempts.get(key);
  if (!entry || entry.expires < now) {
    attempts.set(key, { count: 1, expires: now + 60_000 });
    return false;
  }
  return ++entry.count > 12;
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  const value = await derive(password, salt, 64) as Buffer;
  return salt + ':' + value.toString('hex');
}

export async function verifyPassword(password: string, encoded?: string) {
  const [salt, hash] = (encoded ?? '00000000000000000000000000000000:' + '00'.repeat(64)).split(':');
  const value = await derive(password, salt, 64) as Buffer;
  return timingSafeEqual(value, Buffer.from(hash, 'hex')) && Boolean(encoded);
}

function readToken(req: Request) {
  return req.headers.cookie?.split(/;\s*/).find(pair => pair.startsWith(cookie + '='))?.slice(cookie.length + 1);
}

export function checkOrigin(req: Request) {
  if (req.get('origin') !== webOrigin) throw new ForbiddenException('Unrecognized request origin');
}

export async function issueSession(userId: string, req: Request, res: Response) {
  const previous = readToken(req);
  if (previous) await db.session.deleteMany({ where: { tokenHash: digest(previous), userId } });
  const token = randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 8 * 60 * 60_000);
  await db.session.create({ data: { tokenHash: digest(token), userId, expiresAt, idleUntil: new Date(Date.now() + idleMs) } });
  res.cookie(cookie, token, { ...cookieOptions, expires: expiresAt });
}

export async function endSession(req: Request, res: Response) {
  const token = readToken(req);
  if (token) await db.session.deleteMany({ where: { tokenHash: digest(token) } });
  res.clearCookie(cookie, cookieOptions);
}

export async function session(req: Request, mutation = false) {
  if (mutation) checkOrigin(req);
  const token = readToken(req);
  if (!token || !/^[a-f\d]{64}$/.test(token)) throw new UnauthorizedException('Sign in first');
  const tokenHash = digest(token);
  const found = await db.session.findUnique({ where: { tokenHash }, include: { user: { include: { grants: true } } } });
  const now = new Date();
  if (!found?.user.active || found.expiresAt <= now || found.idleUntil <= now) {
    throw new UnauthorizedException('Session expired. Sign in again.');
  }
  if (mutation && req.get('x-csrf-token') !== csrf(token)) throw new ForbiddenException('Request verification failed');
  if (+found.idleUntil - +now < idleMs - 60_000) {
    await db.session.updateMany({ where: { tokenHash }, data: { idleUntil: new Date(+now + idleMs) } });
  }
  return { id: found.user.id, email: found.user.email, name: found.user.displayName,
    org: found.user.organizationId, grants: found.user.grants, csrf: csrf(token) };
}

export type Actor = Awaited<ReturnType<typeof session>>;
export const roles = {
  register: ['ADMIN', 'OPERATIONS', 'ORIGIN'],
  dispatch: ['ADMIN', 'OPERATIONS', 'ORIGIN', 'FIELD_SUPERVISOR'],
  receive: ['ADMIN', 'OPERATIONS', 'RECEIVER', 'FIELD_SUPERVISOR'],
  reconcile: ['ADMIN', 'OPERATIONS', 'RECEIVER', 'FIELD_SUPERVISOR'],
  resolve: ['ADMIN', 'OPERATIONS'],
  observe: ['ADMIN', 'OPERATIONS', 'ORIGIN', 'RECEIVER', 'DRIVER', 'FIELD_SUPERVISOR'],
  audit: ['ADMIN', 'OPERATIONS', 'AUDITOR'],
} satisfies Record<string, Role[]>;

export function can(actor: Actor, site: string, allowed?: Role[]) {
  return actor.grants.some((grant: Grant) => grant.locationId === site &&
    (allowed ? allowed.includes(grant.role) : grant.role !== 'DRIVER'));
}

export function requireSite(actor: Actor, site: string, allowed: Role[]) {
  if (!can(actor, site, allowed)) throw new ForbiddenException('Your location role does not permit this action');
}
