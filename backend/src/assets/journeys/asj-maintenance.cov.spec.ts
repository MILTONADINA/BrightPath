import { ErrorCode } from '../../common/errors/error-codes';

jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));
import { intentDigest, resolveJourneyScope } from './asj-context.helper';
import { AssetJourneyMaintenanceService } from './asj-maintenance.service';
import {
  ASSET,
  INTENT,
  SCHOOL,
  SCOPE,
  makeFakePrisma,
} from './asj-test-fixtures.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';

const faultDto = {
  organizationId: SCHOOL,
  intent_id: INTENT,
  assetId: ASSET,
  risk: 'LOW',
  description: 'noise',
} as const;
const woDto = {
  organizationId: SCHOOL,
  intent_id: INTENT,
  faultId: 'f',
  performerId: 'p',
  parts: [],
  costAmount: '10',
  costCurrency: 'KES',
  evidenceRef: 'ev',
} as const;
const accDto = {
  organizationId: SCHOOL,
  intent_id: INTENT,
  safetyInspectionRef: 'insp-1',
  inspectionOutcome: 'PASSED',
  condition: 'good',
  baseCustodyVersion: 2,
} as const;

describe('asset journey maintenance service coverage', () => {
  let prisma: ReturnType<typeof makeFakePrisma>;
  let service: AssetJourneyMaintenanceService;
  beforeEach(() => {
    (resolveJourneyScope as jest.Mock).mockResolvedValue(SCOPE);
    prisma = makeFakePrisma();
    service = new AssetJourneyMaintenanceService(
      prisma as unknown as PrismaService,
    );
  });

  it('reportFault replays a stored identical intent without writing', async () => {
    const stored = {
      id: 'f0',
      reported_by: SCOPE.actorId,
      request_digest: intentDigest({ ...faultDto }),
    };
    prisma.maintenance_faults.findFirst.mockResolvedValue(stored);
    prisma.maintenance_out_of_service.findFirst.mockResolvedValue({
      id: 'oos-1',
    });
    // The replay answers the first write's body, rebuilt from the stored rows.
    await expect(
      service.reportFault(SCOPE.actorId, { ...faultDto }),
    ).resolves.toEqual({ fault: stored, outOfServiceId: 'oos-1' });
    expect(prisma.maintenance_faults.create).not.toHaveBeenCalled();
    expect(prisma.maintenance_out_of_service.create).not.toHaveBeenCalled();
  });

  it('reportFault rebuilds a replay only from out-of-service controls in the caller tenant and school', async () => {
    const stored = {
      id: 'f0',
      asset_id: ASSET,
      reported_by: SCOPE.actorId,
      created_at: new Date('2026-06-01T08:00:00.000Z'),
      request_digest: intentDigest({ ...faultDto }),
    };
    prisma.maintenance_faults.findFirst.mockResolvedValue(stored);
    // The fault opened no control (an active one already covered the asset),
    // so the replay reads both the opened-control and the covering-control path.
    prisma.maintenance_out_of_service.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'oos-covering' });
    await expect(
      service.reportFault(SCOPE.actorId, { ...faultDto }),
    ).resolves.toEqual({ fault: stored, outOfServiceId: 'oos-covering' });
    const reads = prisma.maintenance_out_of_service.findFirst.mock.calls;
    expect(reads).toHaveLength(2);
    for (const [args] of reads) {
      expect(args.where).toMatchObject({
        tenant_id: SCOPE.tenantId,
        organization_id: SCOPE.organizationId,
      });
    }
    expect(reads[0][0].where).toMatchObject({ fault_id: 'f0' });
    expect(reads[1][0].where).toMatchObject({ asset_id: ASSET });
  });

  it('reportFault refuses a replay whose out-of-service control no longer exists', async () => {
    const stored = {
      id: 'f0',
      reported_by: SCOPE.actorId,
      request_digest: intentDigest({ ...faultDto }),
    };
    prisma.maintenance_faults.findFirst.mockResolvedValue(stored);
    await expect(
      service.reportFault(SCOPE.actorId, { ...faultDto }),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    expect(prisma.maintenance_faults.create).not.toHaveBeenCalled();
  });

  it('reportFault answers not-found for an asset outside the scope', async () => {
    await expect(
      service.reportFault(SCOPE.actorId, { ...faultDto }),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
    expect(prisma.assets.findFirst.mock.calls[0][0].where).toMatchObject({
      id: ASSET,
      organization_id: SCHOOL,
    });
  });

  it('issueWorkOrder replays a stored identical intent', async () => {
    const stored = { id: 'w0', request_digest: intentDigest({ ...woDto }) };
    prisma.maintenance_work_orders.findFirst.mockResolvedValue(stored);
    await expect(
      service.issueWorkOrder(SCOPE.actorId, { ...woDto, parts: [] }),
    ).resolves.toBe(stored);
    expect(prisma.maintenance_work_orders.create).not.toHaveBeenCalled();
  });

  it('issueWorkOrder answers not-found for an unknown fault', async () => {
    await expect(
      service.issueWorkOrder(SCOPE.actorId, { ...woDto, parts: [] }),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
  });

  it('accept replays a stored identical intent', async () => {
    const stored = {
      id: 'a0',
      request_digest: intentDigest({ workOrderId: 'wo', ...accDto }),
    };
    prisma.maintenance_acceptances.findFirst.mockResolvedValue(stored);
    await expect(
      service.accept(SCOPE.actorId, 'wo', { ...accDto }),
    ).resolves.toBe(stored);
    expect(prisma.maintenance_acceptances.create).not.toHaveBeenCalled();
  });

  it('accept answers not-found for an unknown work order', async () => {
    await expect(
      service.accept(SCOPE.actorId, 'wo', { ...accDto }),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
  });

  it('accept answers not-found when the asset is gone', async () => {
    prisma.maintenance_work_orders.findFirst.mockResolvedValue({
      id: 'wo',
      asset_id: ASSET,
      performer_id: 'p',
      state: 'ISSUED',
    });
    await expect(
      service.accept(SCOPE.actorId, 'wo', { ...accDto }),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
  });

  it('accept rejects a stale custody version before writing', async () => {
    prisma.maintenance_work_orders.findFirst.mockResolvedValue({
      id: 'wo',
      asset_id: ASSET,
      performer_id: 'p',
      state: 'ISSUED',
    });
    prisma.assets.findFirst.mockResolvedValue({
      custody_version: 5,
      condition_version: 1,
    });
    await expect(
      service.accept(SCOPE.actorId, 'wo', { ...accDto }),
    ).rejects.toMatchObject({
      code: ErrorCode.ASSET_STALE_CUSTODY,
    });
    expect(prisma.assets.updateMany).not.toHaveBeenCalled();
  });

  it('accept rejects when the custody CAS loses the race', async () => {
    prisma.maintenance_work_orders.findFirst.mockResolvedValue({
      id: 'wo',
      asset_id: ASSET,
      performer_id: 'p',
      state: 'ISSUED',
    });
    prisma.assets.findFirst.mockResolvedValue({
      custody_version: 2,
      condition_version: 1,
    });
    prisma.assets.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.accept(SCOPE.actorId, 'wo', { ...accDto }),
    ).rejects.toMatchObject({
      code: ErrorCode.ASSET_STALE_CUSTODY,
    });
    expect(prisma.maintenance_acceptances.create).not.toHaveBeenCalled();
  });
});
