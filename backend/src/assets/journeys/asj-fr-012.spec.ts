import { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';

jest.mock('../../common/capabilities/asset-stock-journeys.capabilities', () => ({
  ...jest.requireActual('../../common/capabilities/asset-stock-journeys.capabilities'),
  // Test-only grant so the isolation probes reach the scope check.
  ASSET_JOURNEY_CAPABILITY_GRANTS: { 'asset.report.view': ['test_role'] },
}));
jest.mock('../../common/organization-scope.helper', () => ({
  ...jest.requireActual('../../common/organization-scope.helper'),
  resolveActorCapabilityOrganizationScope: jest.fn(),
}));
import { resolveActorCapabilityOrganizationScope } from '../../common/organization-scope.helper';
import { resolveJourneyScope } from './asj-context.helper';
import { revalidateItem } from './asj-scan-intents.helper';
import { assertUnitMatches, planReceiptLines } from './asj-acquisition.helper';
import { decideReversal } from './asj-disposal.helper';
import { partitionByCurrency } from './asj-reports.helper';
import { requireActivatedClass } from './asj-class-activation.service';
import { ACTOR, ASSET, OTHER_SCHOOL, SCHOOL, TENANT, makeFakePrisma } from './asj-test-fixtures.spec-helper';

const d = (v: string) => new Prisma.Decimal(v);

describe('FR-012 races and per-class invariants each have a test', () => {
  it('two-school direct-object probe: a foreign school answers 404', async () => {
    const prisma = makeFakePrisma();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    (resolveActorCapabilityOrganizationScope as jest.Mock).mockResolvedValue({
      tenantWide: false, organizationIds: [SCHOOL],
    });
    await expect(resolveJourneyScope(prisma as never, ACTOR, 'asset.report.view', OTHER_SCHOOL)).rejects.toMatchObject({
      status: 404,
    });
    await expect(resolveJourneyScope(prisma as never, ACTOR, 'asset.report.view', SCHOOL)).resolves.toEqual({
      tenantId: TENANT, organizationId: SCHOOL, actorId: ACTOR,
    });
  });

  it('two-tenant probe: the tenant comes from the caller profile, never the request', async () => {
    const prisma = makeFakePrisma();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-b' });
    (resolveActorCapabilityOrganizationScope as jest.Mock).mockResolvedValue({ tenantWide: true, organizationIds: [] });
    const scope = await resolveJourneyScope(prisma as never, ACTOR, 'asset.report.view', SCHOOL);
    expect(scope.tenantId).toBe('tenant-b');
  });

  it('a reused barcode/serial resolving to two assets is a conflict', () => {
    const a = { id: ASSET, custody_version: 1, status: 'in_use', barcode: 'X' };
    const item = { schemaVersion: 1, principalId: ACTOR, deviceId: 'd', deviceSequence: 1, identityHint: 'X',
      baseVersion: 1, quantity: '1', unit: 'pc', capturedAt: '2026-01-01T00:00:00Z' };
    expect(revalidateItem(item, [a, { ...a, id: 'b' }], true).reason).toBe('AMBIGUOUS_IDENTITY');
  });

  it('partial receipt and refused quantity never go negative', () => {
    expect(() =>
      planReceiptLines({ committed: d('5'), previouslyAccepted: d('0'), delivered: d('1'), refused: d('2'), excessPolicy: 'REFUSE' }),
    ).toThrow();
  });

  it('unit mixing is rejected', () => {
    expect(() => assertUnitMatches('kg', 'g')).toThrow(expect.objectContaining({ code: ErrorCode.ASSET_UNIT_MISMATCH }));
  });

  it('a restored DISPOSED row of a destroyed asset still cannot be reversed', () => {
    expect(
      decideReversal({ state: 'DISPOSED', method: 'DESTRUCTION', custodyRecoverable: true, custodyVerificationRef: 'restored' }),
    ).toEqual({ kind: 'FORWARD_CORRECTION_ONLY' });
  });

  it('multi-currency reports keep currencies apart', () => {
    const { partitions } = partitionByCurrency([
      { purchase_currency: 'KES', _count: { _all: 1 }, _sum: { purchase_price: d('1') } },
      { purchase_currency: 'UGX', _count: { _all: 1 }, _sum: { purchase_price: d('1') } },
    ]);
    expect(partitions).toHaveLength(2);
  });

  it('one activated class never releases another', async () => {
    const prisma = makeFakePrisma();
    prisma.asset_class_activation_inputs.findFirst.mockResolvedValue(null);
    await expect(
      requireActivatedClass(prisma as never, { tenant_id: TENANT, organization_id: SCHOOL }, 'class-b', 'assignment'),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_CLASS_INPUTS_MISSING });
    expect(prisma.asset_class_activation_inputs.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ asset_category_id: 'class-b' }) }),
    );
  });

  // Lot/expiry and stock-ledger negative-balance cases need the Feature 59
  // stock_movements ledger, which is not on dev yet.
  it.todo('lot expiry race against the Feature 59 stock ledger');
  it.todo('negative stock is refused by the Feature 59 stock ledger under concurrent issue');
});
