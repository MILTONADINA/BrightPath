/**
 * FR-004: CSV, email and manual upload are external disclosures under the
 * BP-EXPORT-001 lifecycle: purpose-bound capability, verified recipient,
 * irreversibility acknowledgment, approved expiry, audit.
 */
import { ForbiddenException } from '@nestjs/common';
import * as capabilities from './capabilities/provider-data-exchange.capabilities';
import { ErrorCode } from './errors/error-codes';
import * as orgGuard from './organization-tenant-guard';
import { ProviderDataExchangeExportService } from '../export/provider-data-exchange-export.service';
import { ProviderDataExchangeCreateExportSnapshotDto } from '../export/dto/provider-data-exchange.dto';
import { PROVIDER_DATA_EXCHANGE_EXPORT_POLICY } from '../export/provider-data-exchange.helper';

const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const ACTOR = '33333333-3333-4333-8333-333333333333';
const RCP = '44444444-4444-4444-8444-444444444444';
const FUTURE = new Date(Date.now() + 86_400_000);

function makePrisma(recipient: object | null) {
  const prisma: any = {
    export_snapshots: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'snap1', created_at: new Date(), ...data }),
        ),
    },
    external_recipients: { findFirst: jest.fn().mockResolvedValue(recipient) },
    students: { count: jest.fn().mockResolvedValue(3) },
    staff: { count: jest.fn().mockResolvedValue(0) },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  prisma.$transaction = jest.fn((fn: (tx: unknown) => unknown) => fn(prisma));
  return prisma;
}

const verified = (o: object = {}) => ({
  verification_state: 'verified',
  expires_at: FUTURE,
  purposes: ['statutory_return'],
  ...o,
});
const req = (
  o: Partial<ProviderDataExchangeCreateExportSnapshotDto> = {},
): ProviderDataExchangeCreateExportSnapshotDto => ({
  intent_id: '55555555-5555-4555-8555-555555555555',
  dataset: 'students',
  purpose: 'statutory_return',
  recipient_id: RCP,
  acknowledge_irreversible: true,
  ...o,
});

describe('BP-BLUEPRINT-0458-001 FR-004 manual export is an external disclosure', () => {
  const policy = PROVIDER_DATA_EXCHANGE_EXPORT_POLICY as any;
  const original = {
    allow: policy.allowlistByDataset,
    ttl: policy.snapshotTtlMs,
  };
  beforeEach(() => {
    jest
      .spyOn(capabilities, 'assertProviderDataExchangeCapability')
      .mockImplementation(() => undefined);
    jest
      .spyOn(orgGuard, 'resolveActorCapabilityOrganizationId')
      .mockResolvedValue(ORG);
  });
  afterEach(() => {
    jest.restoreAllMocks();
    policy.allowlistByDataset = original.allow;
    policy.snapshotTtlMs = original.ttl;
  });

  it('role rank alone never grants export.generate (deny-by-default grants)', async () => {
    jest.restoreAllMocks();
    const prisma = makePrisma(verified());
    await expect(
      new ProviderDataExchangeExportService(prisma).createSnapshot(
        ACTOR,
        T,
        ['admin', 'principal'],
        req(),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.export_snapshots.create).not.toHaveBeenCalled();
  });

  it.each([
    ['unverified', { verification_state: 'pending' }],
    ['expired', { expires_at: new Date(Date.now() - 1000) }],
    ['verified for another purpose', { purposes: ['other_purpose'] }],
  ])(
    'refuses a recipient that is %s with RECIPIENT_NOT_VERIFIED',
    async (_label, o) => {
      const prisma = makePrisma(verified(o));
      await expect(
        new ProviderDataExchangeExportService(prisma).createSnapshot(
          ACTOR,
          T,
          ['admin'],
          req(),
        ),
      ).rejects.toMatchObject({ code: ErrorCode.RECIPIENT_NOT_VERIFIED });
      expect(prisma.audit_logs.create.mock.calls[0][0].data).toMatchObject({
        action: 'export.refused',
        status: 'denied',
      });
      expect(prisma.export_snapshots.create).not.toHaveBeenCalled();
    },
  );

  it('requires the irreversibility acknowledgment', async () => {
    const prisma = makePrisma(verified());
    await expect(
      new ProviderDataExchangeExportService(prisma).createSnapshot(
        ACTOR,
        T,
        ['admin'],
        req({ acknowledge_irreversible: false }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.EXPORT_IRREVERSIBILITY_NOT_ACKNOWLEDGED,
    });
  });

  it('refuses while no purpose allowlist or expiry is approved (OWNER-EXPORT-001)', async () => {
    const prisma = makePrisma(verified());
    await expect(
      new ProviderDataExchangeExportService(prisma).createSnapshot(
        ACTOR,
        T,
        ['admin'],
        req(),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.EXPORT_PURPOSE_NOT_AUTHORIZED });
  });

  it('with an approved policy, records an immutable bounded snapshot with expiry and completeness, scoped and audited', async () => {
    policy.allowlistByDataset = {
      students: { statutory_return: ['admission_number'] },
      staff: {},
    };
    policy.snapshotTtlMs = 3_600_000;
    const prisma = makePrisma(verified());
    const view: any = await new ProviderDataExchangeExportService(
      prisma,
    ).createSnapshot(ACTOR, T, ['admin'], req());
    expect(view).toMatchObject({
      columns: ['admission_number'],
      row_count: 3,
      is_partial: false,
      completeness_code: null,
    });
    expect(prisma.students.count.mock.calls[0][0].where).toEqual({
      tenant_id: T,
      organization_id: ORG,
      deleted_at: null,
    });
    expect(prisma.external_recipients.findFirst.mock.calls[0][0].where).toEqual(
      { tenant_id: T, organization_id: ORG, id: RCP },
    );
    expect(prisma.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'export.generated',
    );
  });

  it('a replayed intent returns the original snapshot, never a second disclosure', async () => {
    const prisma = makePrisma(verified());
    prisma.export_snapshots.findFirst.mockResolvedValue({
      id: 'snap0',
      intent_id: req().intent_id,
      dataset: 'students',
      purpose: 'statutory_return',
      recipient_id: RCP,
      columns: ['admission_number'],
      row_count: 3,
      is_partial: false,
      partial_reason: null,
      expires_at: FUTURE,
      acknowledged_at: new Date(),
      created_at: new Date(),
    });
    const view: any = await new ProviderDataExchangeExportService(
      prisma,
    ).createSnapshot(ACTOR, T, ['admin'], req());
    expect(view.id).toBe('snap0');
    expect(prisma.export_snapshots.create).not.toHaveBeenCalled();
  });
});
