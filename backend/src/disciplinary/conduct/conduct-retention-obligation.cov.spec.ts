import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
jest.mock('./conduct-evidence-custody.helper', () => ({
  ...jest.requireActual('./conduct-evidence-custody.helper'),
  resolveEvidenceScope: jest
    .fn()
    .mockResolvedValue({ tenantWide: false, organizationIds: ['org'] }),
}));
jest.mock('./conduct-purpose-access.helper', () => ({
  loadPrincipalGrants: jest.fn().mockResolvedValue([]),
  decidePartitions: jest.fn().mockReturnValue({}),
  requirePurposeGrant: jest.fn(),
}));
jest.mock('./conduct-outcome-obligation.policy', () => ({
  assertObligationKindEnabled: jest.fn(),
  assertSeparateObligationApprover: jest.fn(),
  assertSupportRecordMatches: jest.fn(),
}));

import { Prisma } from '@prisma/client';
import { ConductOutcomeObligationService } from './conduct-outcome-obligation.service';
import { persistRetentionRun } from './conduct-retention-run.helper';
import { intakeRequestDigest } from './conduct-intake.helper';

const unique = () =>
  new Prisma.PrismaClientKnownRequestError('u', {
    code: 'P2002',
    clientVersion: 'x',
  });

describe('persistRetentionRun', () => {
  const dto: any = {
    intent_id: 'i1',
    legal_basis_ref: 'law',
    reviewed_by: 'rev',
  };
  const run = (prisma: any) =>
    persistRetentionRun(prisma, 'tn', 'actor', 'org', dto, 'dg', [], false);

  it('writes the run and its audit row in one transaction under the school', async () => {
    const tx: any = {
      conduct_retention_runs: {
        create: jest.fn().mockResolvedValue({ id: 'r1' }),
      },
      ...auditFactsFake(),
      audit_logs: { create: jest.fn() },
    };
    const prisma: any = { $transaction: jest.fn(async (fn: any) => fn(tx)) };
    await expect(run(prisma)).resolves.toEqual({
      id: 'r1',
      partial: false,
      outcomes: [],
      replayed: false,
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: 'tn',
      school_id: 'org',
    });
  });

  it('maps a unique violation to the reused-intent conflict and rethrows other errors', async () => {
    await expect(
      run({ $transaction: jest.fn().mockRejectedValue(unique()) }),
    ).rejects.toThrow('intent_id was already used');
    const boom = new Error('db down');
    await expect(
      run({ $transaction: jest.fn().mockRejectedValue(boom) }),
    ).rejects.toBe(boom);
  });
});

describe('ConductOutcomeObligationService concurrent link', () => {
  const dto: any = {
    obligation_kind: 'counseling',
    linked_record_id: 'rec',
    reason: 'support',
    intent_id: 'i1',
  };
  const outcome = {
    id: 'o1',
    incident_id: 'inc',
    student_id: 'stu',
    approved_by: 'boss',
    students: { organization_id: 'org' },
  };
  function build() {
    const prisma: any = {
      disciplinary_sanctions: {
        findFirst: jest.fn().mockResolvedValue(outcome),
      },
      counseling_sessions: {
        findFirst: jest.fn().mockResolvedValue({ student_id: 'stu' }),
      },
      conduct_outcome_obligations: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest.fn(),
    };
    return { prisma, service: new ConductOutcomeObligationService(prisma) };
  }

  it('replays the race winner when the same intent already linked the record', async () => {
    const { prisma, service } = build();
    prisma.$transaction.mockRejectedValue(unique());
    const digest = intakeRequestDigest({
      ...dto,
      outcome_id: 'o1',
      actor_id: 'actor',
    });
    const row = {
      id: 'ob0',
      request_digest: digest,
      obligation_kind: 'counseling',
      linked_record_id: 'rec',
      reason: 'support',
      sanction_id: 'o1',
      behavior_incident_id: 'inc',
      created_at: new Date(),
    };
    prisma.conduct_outcome_obligations.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row);
    await expect(
      service.linkObligation('tn', 'actor', 'o1', dto),
    ).resolves.toMatchObject({ replayed: true });
  });

  it('reports OBLIGATION_ALREADY_LINKED when the record was linked under another intent', async () => {
    const { prisma, service } = build();
    prisma.$transaction.mockRejectedValue(unique());
    await expect(
      service.linkObligation('tn', 'actor', 'o1', dto),
    ).rejects.toMatchObject({
      response: { code: 'OBLIGATION_ALREADY_LINKED' },
    });
  });

  it('rethrows an unrelated write error unchanged', async () => {
    const { prisma, service } = build();
    const boom = new Error('db down');
    prisma.$transaction.mockRejectedValue(boom);
    await expect(service.linkObligation('tn', 'actor', 'o1', dto)).rejects.toBe(
      boom,
    );
  });
});
