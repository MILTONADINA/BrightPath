import { Prisma } from '@prisma/client';
import { routeResponseMismatches } from '../../common/testing/response-shape.spec-helper';
import { selectHonouringPrisma } from '../../common/testing/prisma-select.spec-helper';
import { AssetJourneyReportsController } from './asj-reports.controller';
import { AssetJourneyReportsService } from './asj-reports.service';
import { AssetJourneyScanIntentsService } from './asj-scan-intents.service';
import {
  fakePrisma,
  modelRow,
  NOW,
  uuid,
} from '../asset-response-shape.spec-helper';

jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual<object>('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));

import { resolveJourneyScope } from './asj-context.helper';

/** INV-CONTRACT-023: report and scan-intent routes publish what their services return. */
const TENANT = uuid(1);
const SCHOOL = uuid(2);
const ACTOR = uuid(3);
const where = { tenant_id: TENANT, organization_id: SCHOOL };
const query = (limit: number) => ({ organizationId: SCHOOL, limit });

const check = (handler: string, value: unknown) =>
  expect(
    routeResponseMismatches(AssetJourneyReportsController, handler, value),
  ).toEqual([]);

beforeEach(() => {
  jest.mocked(resolveJourneyScope).mockResolvedValue({
    tenantId: TENANT,
    organizationId: SCHOOL,
    actorId: ACTOR,
  });
});

describe('INV-CONTRACT-023 asset report and scan responses match their published DTOs', () => {
  it.each([
    ['a further page', 2],
    ['the last page', 10],
  ])(
    'register (%s): priced, unpriced, disposed and lost rows',
    async (_l, limit) => {
      const prisma = fakePrisma();
      const assets = [
        {
          status: 'in_use',
          purchase_price: new Prisma.Decimal('1200.5'),
          purchase_currency: 'KES',
        },
        { status: 'disposed', purchase_price: null, purchase_currency: null },
        { status: 'lost', condition: 'poor' },
        { status: null },
      ].map((extra, i) =>
        modelRow('assets', { ...where, id: uuid(40 + i), ...extra }),
      );
      prisma.assets.findMany.mockResolvedValue(assets.slice(0, limit + 1));
      prisma.assets.count.mockResolvedValue(assets.length);
      const svc = new AssetJourneyReportsService(
        selectHonouringPrisma(prisma) as never,
      );
      const report = await svc.register(ACTOR, query(limit));
      expect(report.data.map((r) => r.purchaseCost === null)).toContain(true);
      check('register', report);
    },
  );

  it('valuation: currency partitions and a currency-missing group', async () => {
    const prisma = fakePrisma();
    prisma.assets.groupBy = jest.fn().mockResolvedValue([
      {
        purchase_currency: 'KES',
        _count: { _all: 3 },
        _sum: { purchase_price: new Prisma.Decimal('300') },
      },
      {
        purchase_currency: 'UGX',
        _count: { _all: 1 },
        _sum: { purchase_price: null },
      },
      {
        purchase_currency: null,
        _count: { _all: 2 },
        _sum: { purchase_price: null },
      },
    ]);
    const svc = new AssetJourneyReportsService(prisma as never);
    check('valuation', await svc.valuation(ACTOR, query(25)));
  });

  it.each([
    ['a further page', 1],
    ['the last page', 5],
  ])('maintenance (%s): active out-of-service controls', async (_l, limit) => {
    const prisma = fakePrisma();
    prisma.maintenance_out_of_service.findMany.mockResolvedValue([
      modelRow('maintenance_out_of_service', {
        ...where,
        id: uuid(50),
        state: 'ACTIVE',
      }),
      modelRow(
        'maintenance_out_of_service',
        { ...where, id: uuid(51), state: 'ACTIVE' },
        { fillNullable: true },
      ),
    ]);
    const svc = new AssetJourneyReportsService(prisma as never);
    check('maintenance', await svc.maintenance(ACTOR, query(limit)));
  });

  it.each([
    ['a further page', 1],
    ['the last page', 5],
  ])(
    'missing (%s): applied LOST transitions, selected columns only',
    async (_l, limit) => {
      const prisma = fakePrisma();
      prisma.asset_assignment_transitions.findMany.mockResolvedValue([
        modelRow('asset_assignment_transitions', {
          ...where,
          id: uuid(60),
          kind: 'LOST',
          outcome: 'APPLIED',
        }),
        modelRow(
          'asset_assignment_transitions',
          { ...where, id: uuid(61), kind: 'LOST', outcome: 'APPLIED' },
          { fillNullable: true },
        ),
      ]);
      const svc = new AssetJourneyReportsService(
        selectHonouringPrisma(prisma) as never,
      );
      check('missing', await svc.missing(ACTOR, query(limit)));
    },
  );

  it.each([
    ['a further page', 1],
    ['the last page', 5],
  ])(
    'stock (%s): lots with and without expiry, held, open variance',
    async (_l, limit) => {
      const item = uuid(80);
      const lot = (lotName: string | null, expiry: Date | null) => ({
        item_id: item,
        unit: 'box',
        lot: lotName,
        expiry,
        bucket: 'ON_HAND',
        _sum: { quantity: new Prisma.Decimal('2.5') },
      });
      const prisma = {
        stock_movements: {
          groupBy: jest
            .fn()
            .mockResolvedValueOnce([{ item_id: item }, { item_id: uuid(81) }])
            .mockResolvedValueOnce([
              lot('L1', new Date('2026-01-01T00:00:00Z')),
              lot(null, null),
            ]),
        },
        stock_reservations: {
          groupBy: jest.fn().mockResolvedValue([
            {
              item_id: item,
              unit: 'box',
              _sum: { quantity: new Prisma.Decimal('1') },
            },
          ]),
        },
        stock_variances: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: uuid(82),
              item_id: item,
              unit: 'box',
              variance_quantity: new Prisma.Decimal('-1'),
            },
          ]),
        },
        stock_corrections: { findMany: jest.fn().mockResolvedValue([]) },
      };
      const svc = new AssetJourneyReportsService(prisma as never);
      check('stock', await svc.stock(ACTOR, query(limit)));
    },
  );

  it('scan: unsupported, principal mismatch, applied and sequence-reused items', async () => {
    const prisma = fakePrisma();
    const asset = {
      id: uuid(70),
      custody_version: 2,
      status: 'in_use',
      barcode: 'BC-1',
      asset_category_id: uuid(71),
    };
    prisma.assets.findMany.mockResolvedValue([asset]);
    prisma.asset_class_activation_inputs.findFirst.mockResolvedValue(
      modelRow('asset_class_activation_inputs', {
        ...where,
        scanner_available: true,
      }),
    );
    prisma.asset_scan_intents.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ request_digest: 'another-digest' });
    const item = (deviceSequence: number, over: object = {}) => ({
      schemaVersion: 1,
      principalId: ACTOR,
      deviceId: 'device-1',
      deviceSequence,
      identityHint: 'BC-1',
      baseVersion: 2,
      quantity: '1',
      unit: 'each',
      capturedAt: NOW.toISOString(),
      ...over,
    });
    prisma.organizations.findFirst.mockResolvedValue({ id: SCHOOL });
    const svc = new AssetJourneyScanIntentsService(prisma as never);
    const body = await svc.ingest(ACTOR, {
      organizationId: SCHOOL,
      items: [
        item(1, { schemaVersion: 9 }),
        item(2, { principalId: uuid(72) }),
        item(3),
        item(4),
      ],
    });
    expect(body.results.map((r) => r.result)).toEqual([
      'UNSUPPORTED_VERSION',
      'CONFLICT',
      'APPLIED',
      'CONFLICT',
    ]);
    check('scan', body);
  });
});
