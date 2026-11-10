/**
 * US-74.2 (BP-BLUEPRINT-0458-AC-001): a manual CSV export to an unverified
 * recipient and a name-matched exam import are both rejected, neither bypasses
 * the disclosure or identity check, and the denial audit carries no payload.
 */
import * as capabilities from './capabilities/provider-data-exchange.capabilities';
import { ErrorCode } from './errors/error-codes';
import * as orgGuard from './organization-tenant-guard';
import { resolveAuthoritativeIdentity } from './graph-provider-data-exchange-policy-helper';
import { ProviderDataExchangeExportService } from '../export/provider-data-exchange-export.service';
import { recipientAddressHash } from '../export/provider-data-exchange.helper';

const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const ACTOR = '33333333-3333-4333-8333-333333333333';
const RCP = '44444444-4444-4444-8444-444444444444';

describe('US-74.2 manual transfer is still a disclosure', () => {
  afterEach(() => jest.restoreAllMocks());

  it('BP-BLUEPRINT-0458-AC-001 manual CSV export to an unverified recipient and name-matched exam import are rejected', async () => {
    jest
      .spyOn(capabilities, 'assertProviderDataExchangeCapability')
      .mockImplementation(() => undefined);
    jest
      .spyOn(orgGuard, 'resolveActorCapabilityOrganizationId')
      .mockResolvedValue(ORG);
    const prisma: any = {
      export_snapshots: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      external_recipients: {
        findFirst: jest
          .fn()
          .mockResolvedValue({
            verification_state: 'pending',
            expires_at: null,
            purposes: ['exam_results'],
          }),
      },
      students: { count: jest.fn() },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    prisma.$transaction = jest.fn((fn: (tx: unknown) => unknown) => fn(prisma));

    await expect(
      new ProviderDataExchangeExportService(prisma).createSnapshot(
        ACTOR,
        T,
        ['admin'],
        {
          intent_id: '55555555-5555-4555-8555-555555555555',
          dataset: 'students',
          purpose: 'exam_results',
          recipient_id: RCP,
          acknowledge_irreversible: true,
        },
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RECIPIENT_NOT_VERIFIED });
    expect(prisma.export_snapshots.create).not.toHaveBeenCalled();
    expect(prisma.students.count).not.toHaveBeenCalled();
    const audit = prisma.audit_logs.create.mock.calls[0][0].data;
    expect(audit).toMatchObject({
      action: 'export.refused',
      status: 'denied',
      tenant_id: T,
      school_id: ORG,
    });
    expect(Object.keys(audit.changes).sort()).toEqual([
      'code',
      'dataset',
      'purpose',
      'recipient_id',
    ]);

    const nameImport = resolveAuthoritativeIdentity({
      connection: 'knec-results',
      basis: 'name',
      nameMatchCount: 2,
      mappings: [],
    });
    expect(nameImport).toMatchObject({
      allowed: false,
      code: ErrorCode.AMBIGUOUS_IDENTITY,
    });
  });

  it('ADMIN or PRINCIPAL rank alone cannot export (capability required)', async () => {
    const prisma: any = { export_snapshots: { findFirst: jest.fn() } };
    await expect(
      new ProviderDataExchangeExportService(prisma).createSnapshot(
        ACTOR,
        T,
        ['admin', 'principal'],
        {
          intent_id: '55555555-5555-4555-8555-555555555555',
          dataset: 'staff',
          purpose: 'payroll',
          recipient_id: RCP,
          acknowledge_irreversible: true,
        },
      ),
    ).rejects.toMatchObject({ response: { code: 'CAPABILITY_REQUIRED' } });
    expect(prisma.export_snapshots.findFirst).not.toHaveBeenCalled();
  });

  it('a recipient address is matched and stored only as a normalized hash', () => {
    expect(recipientAddressHash(' Exams@Board.example ')).toBe(
      recipientAddressHash('exams@board.example'),
    );
    expect(recipientAddressHash('exams@board.example')).toMatch(
      /^[a-f0-9]{64}$/,
    );
  });
});
