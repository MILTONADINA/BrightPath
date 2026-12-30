import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { AssetStockLedgerController } from './asset-stock-ledger.controller';
import { AssetStockLedgerService } from './asset-stock-ledger.service';
import { createLedgerFake, type FakeItem } from './asset-stock-ledger.fake';

/**
 * BP-BLUEPRINT-0764-001 FR-012 over HTTP. The expiry rule refuses an ON_HAND
 * TRANSFER_OUT of an expired lot, so the paired quarantine route is the only
 * HTTP path from ON_HAND to QUARANTINED. This drives the real controller,
 * validation pipe, response projection, service and helpers; only Prisma is a
 * fake and the session guard is a stub that names the caller.
 */
const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '20000000-0000-4000-8000-000000000001';
const ITEM_ID = '30000000-0000-4000-8000-000000000001';
const KEEPER = '40000000-0000-4000-8000-000000000001';
const ITEM: FakeItem = {
  id: ITEM_ID,
  organization_id: SCHOOL,
  unit: 'box',
  asset_class_code: 'ORDINARY_FURNITURE',
  is_active: true,
};
const ROW_KEYS = [
  'approved_by',
  'bucket',
  'created_at',
  'created_by',
  'destination_ref',
  'expiry',
  'id',
  'intent_digest',
  'intent_id',
  'item_id',
  'lot',
  'movement_type',
  'occurred_at',
  'organization_id',
  'quantity',
  'reason',
  'serial',
  'source_ref',
  'tenant_id',
  'unit',
];

let seq = 0;
const intent = () =>
  `60000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;

describe('FR-012 expired-lot quarantine is reachable over HTTP', () => {
  let app: INestApplication;
  let db: ReturnType<typeof createLedgerFake>;

  beforeEach(async () => {
    db = createLedgerFake(ITEM);
    db.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    db.user_roles.findMany.mockResolvedValue([
      { role: 'store_keeper', organization_id: SCHOOL },
    ]);
    db.$transaction.mockImplementation(async (fn: (tx: typeof db) => unknown) =>
      fn(db),
    );
    const builder = Test.createTestingModule({
      controllers: [AssetStockLedgerController],
      providers: [
        AssetStockLedgerService,
        { provide: PrismaService, useValue: db },
      ],
    });
    builder.overrideGuard(SupabaseGuard).useValue({
      canActivate(context: ExecutionContext) {
        context.switchToHttp().getRequest().user = { sub: KEEPER };
        return true;
      },
    });
    builder.overrideGuard(RolesGuard).useValue({ canActivate: () => true });
    const module = await builder.compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new BrightPathValidationPipe());
    app.useGlobalInterceptors(new ResponseInterceptor());
    await app.init();
    const server = app.getHttpServer();
    for (const [lot, expiry] of [
      ['L-OLD', '2020-01-31'],
      ['L-NEW', '2099-12-31'],
    ]) {
      await request(server)
        .post('/api/v1/assets/stores/movements')
        .send({
          intent_id: intent(),
          itemId: ITEM_ID,
          type: 'RECEIPT',
          quantity: '5',
          unit: 'box',
          lot,
          expiry,
          reason: 'delivery',
        })
        .expect(201);
    }
  });
  afterEach(async () => app.close());

  const quarantine = (body: Record<string, unknown> = {}) =>
    request(app.getHttpServer())
      .post('/api/v1/assets/stores/lots/quarantine-expired')
      .send({
        intent_id: intent(),
        itemId: ITEM_ID,
        lot: 'L-OLD',
        unit: 'box',
        reason: 'lot expired',
        ...body,
      });

  it('refuses the single-leg transfer out of an expired lot, then quarantines it through the paired route', async () => {
    const server = app.getHttpServer();
    const refused = await request(server)
      .post('/api/v1/assets/stores/movements')
      .send({
        intent_id: intent(),
        itemId: ITEM_ID,
        type: 'TRANSFER_OUT',
        quantity: '-5',
        unit: 'box',
        lot: 'L-OLD',
        destination: 'QUARANTINED',
        reason: 'lot expired',
      })
      .expect(422);
    expect(refused.body).toMatchObject({ code: 'STOCK.LOT.EXPIRED' });

    const moved = await quarantine().expect(201);
    const data = moved.body.data;
    expect(Object.keys(data).sort()).toEqual([
      'in',
      'out',
      'quantity',
      'replayed',
    ]);
    expect(data.quantity).toBe('5');
    expect(data.replayed).toBe(false);
    expect(Object.keys(data.out).sort()).toEqual(
      ROW_KEYS.filter((k) => k in data.out),
    );
    expect(data.out).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      movement_type: 'TRANSFER_OUT',
      bucket: 'ON_HAND',
      lot: 'L-OLD',
      quantity: '-5',
      destination_ref: 'QUARANTINED',
    });
    expect(data.in).toMatchObject({
      movement_type: 'TRANSFER_IN',
      bucket: 'QUARANTINED',
      lot: 'L-OLD',
      quantity: '5',
      source_ref: 'ON_HAND',
    });

    const balance = await request(server)
      .get(`/api/v1/assets/stores/items/${ITEM_ID}/balance`)
      .expect(200);
    expect(balance.body.data).toMatchObject({
      on_hand: '5',
      quarantined: '5',
    });
  });

  it('refuses an unexpired lot with 422 STOCK.LOT.NOT_EXPIRED and a body naming a quantity with 400', async () => {
    const rows = db.stock_movements.rows.length;
    const early = await quarantine({ lot: 'L-NEW' }).expect(422);
    expect(early.body).toMatchObject({ code: 'STOCK.LOT.NOT_EXPIRED' });
    // The quantity is derived from the ledger, never accepted from the caller.
    await quarantine({ quantity: '1' }).expect(400);
    expect(db.stock_movements.rows.length).toBe(rows);
  });
});
