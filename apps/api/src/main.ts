import 'reflect-metadata';
import {
  Body, Controller, Get, Module, Param, Post, Put, Query, Req, Res, HttpCode,
  HttpException, UnauthorizedException,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { Request, Response } from 'express';
import QRCode from 'qrcode';
import { db, guidedDemo } from './db';
import { checkOrigin, endSession, issueSession, rateLimited, requireSite, roles, session, verifyPassword } from './access';
import { caseSchema, draftSchema, driverSchema, eventBatchSchema, id, loginSchema, manifestSchema, parse, registerSchema, resolveSchema, scanSchema, versionSchema } from './contracts';
import { farmerSchema, farmerStatusSchema, farmerConfirmationSchema, farmerCaseSchema } from './contracts';
import * as farmers from './farmers';
import * as flow from './logistics';

@Controller()
class ApiController {
  @Get('health')
  async health() {
    await db.$queryRaw`SELECT 1`;
    return { status: 'ok', environment: 'DEMO ONLY', ...(guidedDemo ? { guidedDemo: true } : {}) };
  }

  @Post('auth/login')
  @HttpCode(200)
  async login(@Body() body: unknown, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    checkOrigin(req);
    const input = parse(loginSchema, body);
    if (rateLimited(req.ip || 'local') || rateLimited(input.email)) {
      res.setHeader('Retry-After', '60');
      throw new HttpException('Wait one minute and retry', 429);
    }
    const user = await db.user.findUnique({ where: { email: input.email } });
    const credentials = await verifyPassword(input.password, user?.passwordHash);
    if (!credentials || !user?.active) throw new UnauthorizedException('Invalid credentials');
    await issueSession(user.id, req, res);
    return { signedIn: true };
  }

  @Post('auth/logout')
  @HttpCode(200)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await session(req, true);
    await endSession(req, res);
    return { signedOut: true };
  }

  @Get('auth/session')
  who(@Req() req: Request) { return session(req); }

  @Get('overview')
  async overview(@Req() req: Request) { return flow.overview(await session(req)); }

  @Get('destinations')
  async destinations(@Req() req: Request, @Query('origin') origin: string) {
    return flow.destinations(await session(req), parse(id, origin));
  }

  @Get('crates/:id')
  async crate(@Req() req: Request, @Param('id') crateId: string) {
    return flow.getCrate(await session(req), parse(id, crateId));
  }

  @Get('crates/:id/label')
  async label(@Req() req: Request, @Param('id') crateId: string) {
    const value = await flow.label(await session(req), parse(id, crateId));
    return { code: value.code, image: await QRCode.toDataURL(value.payload, { errorCorrectionLevel: 'M', margin: 4, width: 320 }) };
  }

  @Post('crates')
  async register(@Req() req: Request, @Body() body: unknown) {
    const actor = await session(req, true);
    const input = parse(registerSchema, body);
    requireSite(actor, input.site, roles.register);
    return flow.command(actor, this.key(req), 'register', input, tx => flow.register(tx, actor, input));
  }

  @Post('crates/:id/stock-approval')
  async stockApproval(@Req() req: Request, @Param('id') resource: string, @Body() body: unknown) {
    const actor = await session(req, true);
    const crate = parse(id, resource);
    const site = await flow.stockApprovalLocation(actor, crate);
    const input = parse(resolveSchema, body);
    return flow.command(actor, this.key(req), 'stock-approval:' + crate, { ...input, site },
      tx => flow.approveStock(tx, actor, crate, site, input.note));
  }

  @Get('farmers')
  async farmerList(@Req() req: Request) { return farmers.listFarmers(await session(req)); }

  @Get('farmers/:id')
  async farmerDetail(@Req() req: Request, @Param('id') resource: string) {
    return farmers.farmerDetail(await session(req), parse(id, resource));
  }

  @Post('farmers')
  async registerFarmer(@Req() req: Request, @Body() body: unknown) {
    const actor = await session(req, true);
    const input = parse(farmerSchema, body);
    requireSite(actor, input.site, ['FIELD_SUPERVISOR']);
    return flow.command(actor, this.key(req), 'farmer-register', input, tx => farmers.registerFarmer(tx, actor, input));
  }

  @Put('farmers/:id/status')
  async farmerStatus(@Req() req: Request, @Param('id') resource: string, @Body() body: unknown) {
    const actor = await session(req, true);
    const farmer = await farmers.requireFarmer(db, actor, parse(id, resource));
    const input = parse(farmerStatusSchema, body);
    return flow.command(actor, this.key(req), 'farmer-status:' + farmer.id, input,
      tx => farmers.updateFarmerStatus(tx, actor, farmer.id, input.active));
  }

  @Post('farmers/:id/issues')
  issueFarmer(@Req() req: Request, @Param('id') resource: string, @Body() body: unknown) {
    return this.farmerConfirmation(req, resource, body, 'ISSUE');
  }

  @Post('farmers/:id/returns')
  returnFarmer(@Req() req: Request, @Param('id') resource: string, @Body() body: unknown) {
    return this.farmerConfirmation(req, resource, body, 'RETURN');
  }

  private async farmerConfirmation(req: Request, resource: string, body: unknown, action: 'ISSUE' | 'RETURN') {
    const actor = await session(req, true);
    const farmer = await farmers.requireFarmer(db, actor, parse(id, resource));
    const input = parse(farmerConfirmationSchema, body);
    return flow.command(actor, this.key(req), action + ':' + farmer.id, input,
      tx => farmers.confirmFarmerEvent(tx, actor, farmer.id, action, input.scans));
  }

  @Post('farmers/:id/cases')
  async farmerCase(@Req() req: Request, @Param('id') resource: string, @Body() body: unknown) {
    const actor = await session(req, true);
    const farmer = await farmers.requireFarmer(db, actor, parse(id, resource));
    const input = parse(farmerCaseSchema, body);
    return flow.command(actor, this.key(req), 'farmer-case:' + farmer.id, input,
      tx => farmers.reportFarmerCase(tx, actor, farmer.id, input));
  }

  @Post('shipments')
  async draft(@Req() req: Request, @Body() body: unknown) {
    const actor = await session(req, true);
    const input = parse(draftSchema, body);
    requireSite(actor, input.origin, roles.dispatch);
    return flow.command(actor, this.key(req), 'draft', input, tx => flow.draft(tx, actor, input));
  }

  @Put('shipments/:id/manifest')
  async manifest(@Req() req: Request, @Param('id') resource: string, @Body() body: unknown) {
    const actor = await session(req, true);
    const shipment = await flow.getShipment(db, actor, parse(id, resource));
    requireSite(actor, shipment.originId, roles.dispatch);
    const input = parse(manifestSchema, body);
    return flow.command(actor, this.key(req), 'manifest:' + shipment.id, input,
      async tx => flow.manifest(tx, actor, await flow.getShipment(tx, actor, shipment.id), input));
  }

  @Post('shipments/:id/dispatch')
  async dispatch(@Req() req: Request, @Param('id') resource: string, @Body() body: unknown) {
    const actor = await session(req, true);
    const shipment = await flow.getShipment(db, actor, parse(id, resource));
    requireSite(actor, shipment.originId, roles.dispatch);
    const { version } = parse(versionSchema, body);
    return flow.command(actor, this.key(req), 'dispatch:' + shipment.id, { version },
      async tx => flow.dispatch(tx, actor, await flow.getShipment(tx, actor, shipment.id), version));
  }

  @Put('shipments/:id/driver')
  async changeDriver(@Req() req: Request, @Param('id') resource: string, @Body() body: unknown) {
    const actor = await session(req, true);
    const shipment = await flow.getShipment(db, actor, parse(id, resource));
    requireSite(actor, shipment.originId, roles.dispatch);
    const input = parse(driverSchema, body);
    return flow.command(actor, this.key(req), 'draft-driver:' + shipment.id, input,
      async tx => flow.changeDraftDriver(tx, actor, await flow.getShipment(tx, actor, shipment.id), input.version, input.driver));
  }

  @Post('shipments/:id/pickup')
  async pickup(@Req() req: Request, @Param('id') resource: string) {
    const actor = await session(req, true);
    const shipment = await flow.getShipment(db, actor, parse(id, resource));
    flow.requireDriver(actor, shipment, shipment.originId);
    return flow.command(actor, this.key(req), 'pickup:' + shipment.id, {},
      async tx => flow.pickup(tx, actor, await flow.getShipment(tx, actor, shipment.id)));
  }

  @Post('shipments/:id/receipts')
  async receipt(@Req() req: Request, @Param('id') resource: string, @Body() body: unknown) {
    const actor = await session(req, true);
    const shipment = await flow.getShipment(db, actor, parse(id, resource));
    flow.requireReceiptActor(actor, shipment);
    const input = parse(manifestSchema, body);
    return flow.command(actor, this.key(req), 'receipt:' + shipment.id, input,
      async tx => flow.receipt(tx, actor, await flow.getShipment(tx, actor, shipment.id), input));
  }

  @Post('shipments/:id/reconcile')
  async reconcile(@Req() req: Request, @Param('id') resource: string, @Body() body: unknown) {
    const actor = await session(req, true);
    const shipment = await flow.getShipment(db, actor, parse(id, resource));
    flow.requireReceiptActor(actor, shipment, roles.reconcile);
    const { version } = parse(versionSchema, body);
    return flow.command(actor, this.key(req), 'reconcile:' + shipment.id, { version },
      async tx => flow.reconcile(tx, actor, await flow.getShipment(tx, actor, shipment.id), version));
  }

  @Post('shipments/:id/cases')
  async report(@Req() req: Request, @Param('id') resource: string, @Body() body: unknown) {
    const actor = await session(req, true);
    const shipment = await flow.getShipment(db, actor, parse(id, resource));
    const input = parse(caseSchema, body);
    if (!actor.grants.some(g => g.locationId === input.site && roles.observe.some(role => role === g.role))) {
      requireSite(actor, input.site, roles.observe);
    }
    return flow.command(actor, this.key(req), 'case:' + shipment.id, input,
      async tx => flow.report(tx, actor, await flow.getShipment(tx, actor, shipment.id), input));
  }

  @Post('shipments/:id/cases/:caseId/resolve')
  async resolve(@Req() req: Request, @Param('id') resource: string, @Param('caseId') caseId: string, @Body() body: unknown) {
    const actor = await session(req, true);
    const shipment = await flow.getShipment(db, actor, parse(id, resource));
    requireSite(actor, shipment.destinationId, roles.resolve);
    const input = parse(resolveSchema, body);
    const target = parse(id, caseId);
    return flow.command(actor, this.key(req), 'resolve:' + shipment.id + ':' + target, input,
      async tx => flow.resolveCase(tx, actor, await flow.getShipment(tx, actor, shipment.id), target, input.note));
  }

  @Post('observations')
  async scan(@Req() req: Request, @Body() body: unknown) {
    return flow.observe(await session(req, true), parse(scanSchema, body));
  }

  @Post('sync/events')
  @HttpCode(200)
  async sync(@Req() req: Request, @Body() body: unknown) {
    const actor = await session(req, true);
    if (req.get('x-capture-actor') !== actor.id) throw new HttpException('Sign in as the original capture account', 403);
    const { events } = parse(eventBatchSchema, body);
    const results = [];
    for (const event of events) {
      try {
        results.push({ clientId: event.clientId, ...await flow.observe(actor, event) });
      } catch (error) {
        const status = error instanceof HttpException ? error.getStatus() : 500;
        results.push({ clientId: event.clientId, status: status === 409 ? 'CONFLICT' : status < 500 ? 'REJECTED' : 'RETRY',
          message: error instanceof HttpException ? error.message : 'Try again later' });
      }
    }
    return { results };
  }

  private key(req: Request) { return parse(id, req.get('idempotency-key')); }
}

@Module({ controllers: [ApiController] })
class ApiModule {}

async function start() {
  const app = await NestFactory.create(ApiModule, { logger: ['error', 'warn'] });
  app.setGlobalPrefix('api/v1');
  app.use((_req: Request, res: Response, next: () => void) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });
  app.enableShutdownHooks();
  const port = Number(process.env.CRATETRACK_API_PORT || 3001);
  await app.listen(port, '127.0.0.1');
  console.log('CrateTrack local API at http://127.0.0.1:' + port + '/api/v1');
}

void start();
