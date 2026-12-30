jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));
import { resolveJourneyScope, intentDigest } from './asj-context.helper';
import { AssetJourneyScanIntentsService } from './asj-scan-intents.service';
import {
  ACTOR,
  ASSET,
  SCHOOL,
  SCOPE,
  makeFakePrisma,
  writesTo,
} from './asj-test-fixtures.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';

const activation = {
  device_network: 'lan',
  part_lead_time_days: 1,
  maintenance_lead_time_days: 1,
  power_environment: 'grid',
  scanner_available: true,
  local_unit: 'pc',
  local_currency: 'KES',
  procurement_accounting_ref: 'p',
  specialist_safety_ref: 's',
};
const scanItem = {
  schemaVersion: 1,
  principalId: ACTOR,
  deviceId: 'dev',
  deviceSequence: 1,
  assetId: ASSET,
  identityHint: 'BC-1',
  baseVersion: 2,
  quantity: '1',
  unit: 'pc',
  capturedAt: '2026-11-10T08:00:00Z',
};

describe('US-58.6 offline scans replay as typed intents and never become authority', () => {
  beforeEach(() => (resolveJourneyScope as jest.Mock).mockResolvedValue(SCOPE));

  it('replaying a barcode after custody changed returns STALE_CUSTODY and changes nothing', async () => {
    const prisma = makeFakePrisma();
    prisma.assets.findMany.mockResolvedValue([
      {
        id: ASSET,
        custody_version: 5,
        status: 'in_use',
        barcode: 'BC-1',
        asset_category_id: 'c',
      },
    ]);
    prisma.asset_class_activation_inputs.findFirst.mockResolvedValue(
      activation,
    );
    const service = new AssetJourneyScanIntentsService(
      prisma as unknown as PrismaService,
    );
    const out = await service.ingest(ACTOR, {
      organizationId: SCHOOL,
      items: [scanItem],
    });
    expect(out.results[0]).toMatchObject({
      result: 'STALE_CUSTODY',
      currentVersion: 5,
    });
    expect(writesTo(prisma, 'assets')).toBe(0);
    expect(writesTo(prisma, 'asset_reservations')).toBe(0);
  });

  it('a duplicated batch answers DUPLICATE for every applied item and changes no balance', async () => {
    const prisma = makeFakePrisma();
    prisma.asset_scan_intents.findFirst.mockResolvedValue({
      request_digest: intentDigest({ ...scanItem }),
    });
    const service = new AssetJourneyScanIntentsService(
      prisma as unknown as PrismaService,
    );
    const out = await service.ingest(ACTOR, {
      organizationId: SCHOOL,
      items: [scanItem, scanItem],
    });
    expect(out.results.map((r) => r.result)).toEqual([
      'DUPLICATE',
      'DUPLICATE',
    ]);
    expect(writesTo(prisma, 'assets')).toBe(0);
    expect(writesTo(prisma, 'asset_scan_intents')).toBe(0);
  });

  it('an unsupported item does not stop the rest of the batch', async () => {
    const prisma = makeFakePrisma();
    prisma.assets.findMany.mockResolvedValue([
      {
        id: ASSET,
        custody_version: 2,
        status: 'in_use',
        barcode: 'BC-1',
        asset_category_id: 'c',
      },
    ]);
    prisma.asset_class_activation_inputs.findFirst.mockResolvedValue(
      activation,
    );
    const service = new AssetJourneyScanIntentsService(
      prisma as unknown as PrismaService,
    );
    const out = await service.ingest(ACTOR, {
      organizationId: SCHOOL,
      items: [
        { ...scanItem, schemaVersion: 99 },
        { ...scanItem, deviceSequence: 2 },
      ],
    });
    expect(out.results.map((r) => r.result)).toEqual([
      'UNSUPPORTED_VERSION',
      'APPLIED',
    ]);
    expect(writesTo(prisma, 'assets')).toBe(0);
  });

  it('a class without a declared scanner never applies a scan', async () => {
    const prisma = makeFakePrisma();
    prisma.assets.findMany.mockResolvedValue([
      {
        id: ASSET,
        custody_version: 2,
        status: 'in_use',
        barcode: 'BC-1',
        asset_category_id: 'c',
      },
    ]);
    prisma.asset_class_activation_inputs.findFirst.mockResolvedValue({
      ...activation,
      scanner_available: false,
    });
    const service = new AssetJourneyScanIntentsService(
      prisma as unknown as PrismaService,
    );
    const out = await service.ingest(ACTOR, {
      organizationId: SCHOOL,
      items: [scanItem],
    });
    expect(out.results[0]).toMatchObject({
      result: 'CONFLICT',
      reason: 'CLASS_INPUTS_MISSING',
    });
  });
});
