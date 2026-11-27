import { Reflector } from '@nestjs/core';
import { holdsProviderDataExchangeCapability } from '../common/capabilities/provider-data-exchange.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import {
  ExportLifecycleDataset,
  ExportLifecycleGuard,
  LEGACY_EXPORT_ALLOWLISTS,
} from './export-lifecycle-guard';
import {
  PROVIDER_DATA_EXCHANGE_EXPORT_POLICY as POLICY,
  writeExchangeAudit,
} from './provider-data-exchange.helper';
import { checkRecipientForPurpose } from './provider-data-exchange-export.helper';

jest.mock('../common/capabilities/provider-data-exchange.capabilities', () => ({
  ...jest.requireActual(
    '../common/capabilities/provider-data-exchange.capabilities',
  ),
  holdsProviderDataExchangeCapability: jest.fn(),
}));
jest.mock('../common/organization-tenant-guard', () => ({
  resolveActorCapabilityOrganizationId: jest.fn(),
}));
jest.mock('./provider-data-exchange-export.helper', () => ({
  checkRecipientForPurpose: jest.fn(),
}));
jest.mock('./provider-data-exchange.helper', () => ({
  ...jest.requireActual('./provider-data-exchange.helper'),
  writeExchangeAudit: jest.fn(),
}));

const T = 'tenant-1';
const A = 'actor-1';
const S = 'school-1';
const REC = '00000000-0000-4000-8000-0000000000a1';

describe('ExportLifecycleGuard', () => {
  const prisma: any = {};
  const reflector = { get: jest.fn() };
  const guard = new ExportLifecycleGuard(
    prisma,
    reflector as unknown as Reflector,
  );
  const allow = LEGACY_EXPORT_ALLOWLISTS.students as Record<
    string,
    readonly string[]
  >;
  const originalTtl = POLICY.snapshotTtlMs;
  const ctx = (req: any) =>
    ({
      switchToHttp: () => ({ getRequest: () => req }),
      getHandler: () => 'handler',
    }) as any;
  const mkReq = (
    query: object = { purpose: 'audit', recipient_id: REC },
    extra: object = {},
  ): any => ({
    user: { sub: A, tenant_id: T },
    authorizedRoles: ['admin'],
    query,
    ...extra,
  });
  const denied = async (req: any, code: ErrorCode) => {
    await expect(guard.canActivate(ctx(req))).rejects.toMatchObject({ code });
  };
  const lastFacts = () =>
    (writeExchangeAudit as jest.Mock).mock.calls.at(-1)![1];

  beforeEach(() => {
    jest.clearAllMocks();
    reflector.get.mockReturnValue('students');
    (holdsProviderDataExchangeCapability as jest.Mock).mockReturnValue(true);
    (resolveActorCapabilityOrganizationId as jest.Mock).mockResolvedValue(S);
    (checkRecipientForPurpose as jest.Mock).mockResolvedValue(null);
    allow.audit = ['id', 'name'];
    POLICY.snapshotTtlMs = 1000;
  });
  afterAll(() => {
    delete allow.audit;
    POLICY.snapshotTtlMs = originalTtl;
  });

  it('ExportLifecycleDataset stores the dataset as handler metadata', () => {
    class C {
      @ExportLifecycleDataset('grades') h() {}
    }
    expect(Reflect.getMetadataKeys(C.prototype.h)).toContain(
      'bp_export_lifecycle_dataset',
    );
  });

  it('denies and audits a route with no declared dataset', async () => {
    reflector.get.mockReturnValue(undefined);
    await denied(mkReq(), ErrorCode.EXPORT_PURPOSE_NOT_AUTHORIZED);
    expect(lastFacts()).toMatchObject({
      tenantId: T,
      organizationId: null,
      action: 'export.refused',
      outcome: 'denied',
      facts: { dataset: null },
    });
  });

  it('denies a caller without the export capability and names it', async () => {
    (holdsProviderDataExchangeCapability as jest.Mock).mockReturnValue(false);
    await expect(guard.canActivate(ctx(mkReq()))).rejects.toMatchObject({
      code: ErrorCode.EXPORT_CAPABILITY_REQUIRED,
    });
    expect(resolveActorCapabilityOrganizationId).not.toHaveBeenCalled();
  });

  it('falls back to userRoles and then to no roles', async () => {
    const req = mkReq(undefined, {
      authorizedRoles: undefined,
      userRoles: ['principal'],
    });
    await guard.canActivate(ctx(req));
    expect(holdsProviderDataExchangeCapability).toHaveBeenLastCalledWith(
      ['principal'],
      expect.anything(),
    );
    const bare = mkReq(undefined, { authorizedRoles: undefined });
    await guard.canActivate(ctx(bare));
    expect(holdsProviderDataExchangeCapability).toHaveBeenLastCalledWith(
      [],
      expect.anything(),
    );
  });

  it('denies a missing or malformed purpose without echoing it', async () => {
    await denied(
      mkReq({ recipient_id: REC }),
      ErrorCode.EXPORT_PURPOSE_NOT_AUTHORIZED,
    );
    await denied(
      mkReq({ purpose: 'BAD <script>', recipient_id: REC }),
      ErrorCode.EXPORT_PURPOSE_NOT_AUTHORIZED,
    );
    expect(lastFacts().facts.purpose).toBeNull();
  });

  it('denies a missing or non-uuid recipient', async () => {
    await denied(mkReq({ purpose: 'audit' }), ErrorCode.RECIPIENT_NOT_VERIFIED);
    await denied(
      mkReq({ purpose: 'audit', recipient_id: 'x' }),
      ErrorCode.RECIPIENT_NOT_VERIFIED,
    );
    expect(lastFacts().facts).toMatchObject({
      purpose: 'audit',
      recipient_id: null,
    });
  });

  it('denies an unverified recipient inside the resolved school', async () => {
    (checkRecipientForPurpose as jest.Mock).mockResolvedValue({
      code: ErrorCode.RECIPIENT_NOT_VERIFIED,
      message: 'no',
    });
    await denied(mkReq(), ErrorCode.RECIPIENT_NOT_VERIFIED);
    expect(checkRecipientForPurpose).toHaveBeenCalledWith(
      prisma,
      { tenant_id: T, organization_id: S },
      REC,
      'audit',
      expect.any(Date),
    );
    expect(lastFacts().organizationId).toBe(S);
  });

  it('denies a purpose without an approved allowlist (also for grades)', async () => {
    await denied(
      mkReq({ purpose: 'other', recipient_id: REC }),
      ErrorCode.EXPORT_PURPOSE_NOT_AUTHORIZED,
    );
    reflector.get.mockReturnValue('grades');
    await denied(mkReq(), ErrorCode.EXPORT_PURPOSE_NOT_AUTHORIZED);
  });

  it('denies when no snapshot expiry is approved', async () => {
    POLICY.snapshotTtlMs = null;
    await expect(guard.canActivate(ctx(mkReq()))).rejects.toThrow(
      'OWNER-EXPORT-001',
    );
  });

  it('admits and records the lifecycle on the request', async () => {
    const req = mkReq();
    await expect(guard.canActivate(ctx(req))).resolves.toBe(true);
    expect(req.exportLifecycle).toEqual({
      dataset: 'students',
      purpose: 'audit',
      recipientId: REC,
      organizationId: S,
      columns: ['id', 'name'],
    });
    expect(writeExchangeAudit).not.toHaveBeenCalled();
  });

  it('tolerates a request without query', async () => {
    await denied(
      mkReq(undefined, { query: undefined }),
      ErrorCode.EXPORT_PURPOSE_NOT_AUTHORIZED,
    );
  });
});
