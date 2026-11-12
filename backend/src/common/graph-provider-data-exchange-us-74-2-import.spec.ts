/**
 * US-74.2 (BP-BLUEPRINT-0458-AC-001), import half: an exam result file keyed
 * only by learner names is rejected with AMBIGUOUS_IDENTITY before anything is
 * posted, the authoritative identity check cannot be bypassed, and the denial
 * audit fact carries no payload (no name, external id or result value).
 */
import * as capabilities from './capabilities/provider-data-exchange.capabilities';
import { ErrorCode } from './errors/error-codes';
import * as orgGuard from './organization-tenant-guard';
import { ProviderDataExchangeImportService } from '../export/provider-data-exchange-import.service';

const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const ACTOR = '33333333-3333-4333-8333-333333333333';

describe('US-74.2 name-matched exam import is rejected', () => {
  afterEach(() => jest.restoreAllMocks());

  it('BP-BLUEPRINT-0458-AC-001 rejects a name-keyed exam result file with AMBIGUOUS_IDENTITY and a payload-free denial audit', async () => {
    jest
      .spyOn(capabilities, 'assertProviderDataExchangeCapability')
      .mockImplementation(() => undefined);
    jest
      .spyOn(orgGuard, 'resolveActorCapabilityOrganizationId')
      .mockResolvedValue(ORG);
    const prisma: any = {
      identifier_mappings: { findMany: jest.fn().mockResolvedValue([]) },
      audit_logs: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({}),
      },
      grades: { create: jest.fn() },
    };

    const error = await new ProviderDataExchangeImportService(prisma)
      .importResults(ACTOR, T, ['admin'], {
        intent_id: '77777777-7777-4777-8777-777777777777',
        connection: 'knec-results',
        kind: 'exam_result',
        records: [
          {
            match_basis: 'name',
            subject_reference: 'Amina Wanjiru',
            record_date: '2026-03-14',
            values: { mean_grade: 'A-' },
          },
          {
            match_basis: 'text_reference',
            subject_reference: 'Form 4 East, seat 12',
            record_date: '2026-03-14',
            values: { mean_grade: 'B+' },
          },
        ],
      })
      .catch((e: unknown) => e);

    expect(error).toMatchObject({ code: ErrorCode.AMBIGUOUS_IDENTITY });
    expect((error as any).getStatus()).toBe(409);
    expect((error as any).details.persisted).toBe(false);
    expect(prisma.grades.create).not.toHaveBeenCalled();

    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
    const audit = prisma.audit_logs.create.mock.calls[0][0].data;
    expect(audit).toMatchObject({
      action: 'exchange.import.refused',
      status: 'denied',
      tenant_id: T,
      school_id: ORG,
    });
    const serialized = JSON.stringify(audit);
    expect(serialized).not.toContain('Amina');
    expect(serialized).not.toContain('seat 12');
    expect(serialized).not.toContain('A-');
    expect(serialized).not.toContain('B+');
  });
});
