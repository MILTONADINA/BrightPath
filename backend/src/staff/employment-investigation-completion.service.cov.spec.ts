import { Prisma } from '@prisma/client';
import { EmploymentInvestigationCompletionService } from './employment-investigation-completion.service';
import { ErrorCode } from '../common/errors/error-codes';

const investigation = {
  id: 'inv-1',
  organization_id: 'org-1',
  complaint_id: 'case-1',
  staff_id: 'subject-1',
  investigator_staff_id: 'investigator-1',
};

jest.mock('./employment-investigation-completion.helper', () => ({
  auditInvestigationCompleted: jest.fn().mockResolvedValue(undefined),
  countInvestigationItems: jest
    .fn()
    .mockResolvedValue({ evidence_count: 2, interview_count: 1 }),
  investigationNotFound: jest.fn(() => new Error('investigation-not-found')),
  loadScopedInvestigation: jest
    .fn()
    .mockImplementation(() => Promise.resolve(investigation)),
  requireAssignedInvestigator: jest
    .fn()
    .mockResolvedValue({ id: 'investigator-1' }),
}));
jest.mock('./employment-investigation.rules', () => ({
  assertInvestigatorNotConflicted: jest.fn(),
}));

import * as helper from './employment-investigation-completion.helper';
import { assertInvestigatorNotConflicted } from './employment-investigation.rules';

const TENANT = 'tenant-1';
const SCOPE = { tenantWide: true, organizationIds: [] } as never;
const dto = { intent_id: 'idem-test-1' } as never;

function build() {
  const tx: any = {
    employment_investigation_completions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({ id: 'comp-1', ...data }),
        ),
    },
    employment_complaints: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ complainant_staff_id: 'complainant-1' }),
    },
  };
  const prisma: any = {
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  return {
    service: new EmploymentInvestigationCompletionService(prisma),
    tx,
    prisma,
  };
}

describe('EmploymentInvestigationCompletionService coverage', () => {
  beforeEach(() => jest.clearAllMocks());

  it('records a completion with item counts, runs the conflict check and audits it', async () => {
    const { service, tx } = build();
    const out: any = await service.complete(
      'inv-1',
      TENANT,
      SCOPE,
      dto,
      'actor-1',
    );
    expect(out).toMatchObject({
      status: 'completed',
      completed_by: 'actor-1',
      evidence_count: 2,
      interview_count: 1,
    });
    expect(assertInvestigatorNotConflicted).toHaveBeenCalledWith({
      investigatorStaffId: 'investigator-1',
      actorStaffId: 'investigator-1',
      subjectStaffId: 'subject-1',
      complainantStaffId: 'complainant-1',
    });
    expect(helper.auditInvestigationCompleted).toHaveBeenCalledTimes(1);
    expect(
      tx.employment_investigation_completions.create,
    ).toHaveBeenCalledTimes(1);
  });

  it('replays the stored completion for the same intent and investigation', async () => {
    const { service, tx } = build();
    const stored = { id: 'comp-0', investigation_id: 'inv-1' };
    tx.employment_investigation_completions.findFirst.mockResolvedValue(stored);
    await expect(
      service.complete('inv-1', TENANT, SCOPE, dto, 'actor-1'),
    ).resolves.toBe(stored);
    expect(
      tx.employment_investigation_completions.create,
    ).not.toHaveBeenCalled();
  });

  it('refuses an intent reused for a different investigation', async () => {
    const { service, tx } = build();
    tx.employment_investigation_completions.findFirst.mockResolvedValue({
      id: 'comp-0',
      investigation_id: 'inv-other',
    });
    await expect(
      service.complete('inv-1', TENANT, SCOPE, dto, 'actor-1'),
    ).rejects.toMatchObject({
      response: {
        code: ErrorCode.EMPLOYMENT_INTENT_CONFLICT,
        message:
          'This intent id was already used for a different investigation',
      },
    });
  });

  it('refuses a second completion of an already completed investigation', async () => {
    const { service, tx } = build();
    tx.employment_investigation_completions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'comp-0' });
    await expect(
      service.complete('inv-1', TENANT, SCOPE, dto, 'actor-1'),
    ).rejects.toMatchObject({
      response: {
        code: ErrorCode.EMPLOYMENT_INTENT_CONFLICT,
        message: 'This investigation was already completed',
      },
    });
    expect(
      tx.employment_investigation_completions.create,
    ).not.toHaveBeenCalled();
  });

  it('refuses when the complaint of the investigation cannot be found', async () => {
    const { service, tx } = build();
    tx.employment_complaints.findFirst.mockResolvedValue(null);
    await expect(
      service.complete('inv-1', TENANT, SCOPE, dto, 'actor-1'),
    ).rejects.toThrow('investigation-not-found');
    expect(
      tx.employment_investigation_completions.create,
    ).not.toHaveBeenCalled();
  });

  it('maps a unique-constraint race to a conflict and rethrows other errors', async () => {
    const { service, prisma } = build();
    prisma.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    await expect(
      service.complete('inv-1', TENANT, SCOPE, dto, 'actor-1'),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.EMPLOYMENT_INTENT_CONFLICT },
    });
    const boom = new Error('boom');
    prisma.$transaction.mockRejectedValueOnce(boom);
    await expect(
      service.complete('inv-1', TENANT, SCOPE, dto, 'actor-1'),
    ).rejects.toBe(boom);
  });
});
