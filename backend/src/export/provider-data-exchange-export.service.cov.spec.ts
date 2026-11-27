import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { assertProviderDataExchangeCapability } from '../common/capabilities/provider-data-exchange.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import { ProviderDataExchangeExportService } from './provider-data-exchange-export.service';
import {
  PROVIDER_DATA_EXCHANGE_EXPORT_POLICY as POLICY,
  writeExchangeAudit,
} from './provider-data-exchange.helper';
import {
  checkRecipientForPurpose,
  countExportRows,
  snapshotDigest,
  toSnapshotView,
} from './provider-data-exchange-export.helper';

jest.mock('../common/capabilities/provider-data-exchange.capabilities', () => ({
  ...jest.requireActual(
    '../common/capabilities/provider-data-exchange.capabilities',
  ),
  assertProviderDataExchangeCapability: jest.fn(),
}));
jest.mock('../common/organization-tenant-guard', () => ({
  resolveActorCapabilityOrganizationId: jest.fn(),
}));
jest.mock('./provider-data-exchange.helper', () => ({
  ...jest.requireActual('./provider-data-exchange.helper'),
  writeExchangeAudit: jest.fn(),
}));

const T = 'tenant-1';
const S = 'school-1';
const dto: any = {
  intent_id: 'i-1',
  dataset: 'students',
  purpose: 'audit',
  recipient_id: 'r-1',
  acknowledge_irreversible: true,
};
const when = new Date('2026-01-01T00:00:00Z');
const row = (o: object = {}) => ({
  id: 's-1',
  intent_id: 'i-1',
  dataset: 'students',
  purpose: 'audit',
  recipient_id: 'r-1',
  columns: ['id'],
  row_count: 3,
  is_partial: false,
  partial_reason: null,
  expires_at: when,
  acknowledged_at: when,
  created_at: when,
  ...o,
});
const p2002 = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });

function build() {
  const prisma: any = {
    export_snapshots: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
    external_recipients: { findFirst: jest.fn() },
    students: { count: jest.fn().mockResolvedValue(3) },
    staff: { count: jest.fn().mockResolvedValue(2) },
  };
  prisma.$transaction = jest.fn((cb: (tx: unknown) => unknown) => cb(prisma));
  return { prisma, svc: new ProviderDataExchangeExportService(prisma) };
}
const verified = () => ({
  verification_state: 'verified',
  expires_at: new Date(Date.now() + 86_400_000),
  purposes: ['audit'],
});

describe('ProviderDataExchangeExportService.createSnapshot', () => {
  const original = { a: POLICY.allowlistByDataset, t: POLICY.snapshotTtlMs };
  beforeEach(() => {
    jest.clearAllMocks();
    (resolveActorCapabilityOrganizationId as jest.Mock).mockResolvedValue(S);
    POLICY.allowlistByDataset = {
      students: { audit: ['id', 'name'] },
      staff: {},
    };
    POLICY.snapshotTtlMs = 3_600_000;
  });
  afterAll(() => {
    POLICY.allowlistByDataset = original.a;
    POLICY.snapshotTtlMs = original.t;
  });

  it('requires the export capability before anything else', async () => {
    const { svc, prisma } = build();
    (assertProviderDataExchangeCapability as jest.Mock).mockImplementationOnce(
      () => {
        throw new Error('forbidden');
      },
    );
    await expect(svc.createSnapshot('u', T, ['x'], dto)).rejects.toThrow(
      'forbidden',
    );
    expect(prisma.export_snapshots.findFirst).not.toHaveBeenCalled();
  });

  it('replays an identical intent scoped to tenant and school', async () => {
    const { svc, prisma } = build();
    prisma.export_snapshots.findFirst.mockResolvedValue(row());
    const out = await svc.createSnapshot('u', T, ['r'], dto);
    expect(out.id).toBe('s-1');
    expect(prisma.export_snapshots.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: T, organization_id: S, intent_id: 'i-1' },
      }),
    );
    expect(prisma.export_snapshots.create).not.toHaveBeenCalled();
  });

  it('refuses an intent reused with different content', async () => {
    const { svc, prisma } = build();
    prisma.export_snapshots.findFirst.mockResolvedValue(
      row({ purpose: 'other' }),
    );
    await expect(svc.createSnapshot('u', T, ['r'], dto)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('denies and audits when irreversibility is not acknowledged', async () => {
    const { svc } = build();
    await expect(
      svc.createSnapshot('u', T, ['r'], {
        ...dto,
        acknowledge_irreversible: false,
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.EXPORT_IRREVERSIBILITY_NOT_ACKNOWLEDGED,
    });
    expect(writeExchangeAudit).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        tenantId: T,
        organizationId: S,
        action: 'export.refused',
        outcome: 'denied',
        facts: expect.objectContaining({
          code: ErrorCode.EXPORT_IRREVERSIBILITY_NOT_ACKNOWLEDGED,
        }),
      }),
    );
  });

  it('denies an unknown recipient', async () => {
    const { svc, prisma } = build();
    prisma.external_recipients.findFirst.mockResolvedValue(null);
    await expect(svc.createSnapshot('u', T, ['r'], dto)).rejects.toMatchObject({
      code: ErrorCode.EXCHANGE_RECIPIENT_NOT_FOUND,
    });
    expect(prisma.external_recipients.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: T, organization_id: S, id: 'r-1' },
      }),
    );
  });

  it('denies a purpose with no allowlist', async () => {
    const { svc, prisma } = build();
    prisma.external_recipients.findFirst.mockResolvedValue(verified());
    await expect(
      svc.createSnapshot('u', T, ['r'], { ...dto, purpose: 'unknown' }),
    ).rejects.toMatchObject({ code: ErrorCode.RECIPIENT_NOT_VERIFIED });
  });

  it('denies columns outside the allowlist', async () => {
    const { svc, prisma } = build();
    prisma.external_recipients.findFirst.mockResolvedValue(verified());
    await expect(
      svc.createSnapshot('u', T, ['r'], { ...dto, columns: ['secret'] }),
    ).rejects.toMatchObject({ code: ErrorCode.EXPORT_PURPOSE_NOT_AUTHORIZED });
  });

  it('denies when no snapshot expiry is approved', async () => {
    POLICY.snapshotTtlMs = null;
    const { svc, prisma } = build();
    prisma.external_recipients.findFirst.mockResolvedValue(verified());
    await expect(svc.createSnapshot('u', T, ['r'], dto)).rejects.toThrow(
      'No approved snapshot expiry',
    );
  });

  it('creates a snapshot with derived columns and success audit', async () => {
    const { svc, prisma } = build();
    prisma.external_recipients.findFirst.mockResolvedValue(verified());
    prisma.export_snapshots.create.mockResolvedValue(
      row({ columns: ['id', 'name'] }),
    );
    const out = await svc.createSnapshot('u', T, ['r'], dto);
    expect(out.columns).toEqual(['id', 'name']);
    const data = prisma.export_snapshots.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: T,
      organization_id: S,
      columns: ['id', 'name'],
      row_count: 3,
      is_partial: false,
      partial_reason: null,
      created_by: 'u',
    });
    expect(data.expires_at.getTime() - data.acknowledged_at.getTime()).toBe(
      3_600_000,
    );
    expect(writeExchangeAudit).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({
        action: 'export.generated',
        outcome: 'success',
        resourceId: 's-1',
      }),
    );
    expect(prisma.students.count).toHaveBeenCalledWith({
      where: { tenant_id: T, organization_id: S, deleted_at: null },
    });
  });

  it('returns the concurrent winner on a unique violation', async () => {
    const { svc, prisma } = build();
    prisma.external_recipients.findFirst.mockResolvedValue(verified());
    prisma.export_snapshots.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row());
    prisma.export_snapshots.create.mockRejectedValue(p2002());
    expect((await svc.createSnapshot('u', T, ['r'], dto)).id).toBe('s-1');
  });

  it('rethrows a unique violation with no winner and other errors', async () => {
    const { svc, prisma } = build();
    prisma.external_recipients.findFirst.mockResolvedValue(verified());
    const dup = p2002();
    prisma.export_snapshots.create.mockRejectedValue(dup);
    await expect(svc.createSnapshot('u', T, ['r'], dto)).rejects.toBe(dup);
    const boom = new Error('boom');
    prisma.export_snapshots.create.mockRejectedValue(boom);
    await expect(svc.createSnapshot('u', T, ['r'], dto)).rejects.toBe(boom);
  });
});

describe('export helper', () => {
  it('checkRecipientForPurpose rejects unverified, expired, null-expiry and wrong-purpose', async () => {
    const prisma: any = { external_recipients: { findFirst: jest.fn() } };
    const now = new Date();
    const f = prisma.external_recipients.findFirst;
    f.mockResolvedValueOnce({ ...verified(), verification_state: 'pending' });
    expect(
      (
        await checkRecipientForPurpose(
          prisma,
          { tenant_id: T, organization_id: S },
          'r',
          'audit',
          now,
        )
      )?.code,
    ).toBe(ErrorCode.RECIPIENT_NOT_VERIFIED);
    f.mockResolvedValueOnce({ ...verified(), expires_at: null });
    expect(
      await checkRecipientForPurpose(
        prisma,
        { tenant_id: T, organization_id: S },
        'r',
        'audit',
        now,
      ),
    ).not.toBeNull();
    f.mockResolvedValueOnce({
      ...verified(),
      expires_at: new Date(now.getTime() - 1),
    });
    expect(
      await checkRecipientForPurpose(
        prisma,
        { tenant_id: T, organization_id: S },
        'r',
        'audit',
        now,
      ),
    ).not.toBeNull();
    f.mockResolvedValueOnce(verified());
    expect(
      await checkRecipientForPurpose(
        prisma,
        { tenant_id: T, organization_id: S },
        'r',
        'other',
        now,
      ),
    ).not.toBeNull();
    f.mockResolvedValueOnce(verified());
    expect(
      await checkRecipientForPurpose(
        prisma,
        { tenant_id: T, organization_id: S },
        'r',
        'audit',
        now,
      ),
    ).toBeNull();
  });

  it('countExportRows counts staff and caps at the ceiling', async () => {
    const prisma: any = {
      students: { count: jest.fn() },
      staff: { count: jest.fn().mockResolvedValue(250_000) },
    };
    const out = await countExportRows(
      prisma,
      { tenant_id: T, organization_id: S },
      'staff',
    );
    expect(out).toEqual({ rowCount: 200_000, totalAvailable: 250_000 });
    expect(prisma.students.count).not.toHaveBeenCalled();
  });

  it('toSnapshotView flags partial snapshots', () => {
    expect(
      toSnapshotView(
        row({ is_partial: true, partial_reason: 'row_ceiling' }) as never,
      ).completeness_code,
    ).toBe(ErrorCode.EXPORT_PARTIAL);
    expect(
      snapshotDigest({ dataset: 'a', purpose: 'b', recipient_id: 'c' }),
    ).toContain('"recipient_id"');
  });
});
