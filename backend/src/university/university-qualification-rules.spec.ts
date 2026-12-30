/** Feature 88 J150, J151, J155, J156: the refusals that protect each record. */
import { Logger } from '@nestjs/common';
import * as audit from '../audit/integrity/audit-legacy-with-fact.helper';
import { QualificationFactsService } from './qualifications/qualification-facts.service';
import { QualificationPoliciesService } from './qualifications/qualification-policies.service';

const ACTOR = {
  tenantId: 'a0000000-0000-4000-8000-00000000000a',
  organizationId: 'b0000000-0000-4000-8000-00000000000b',
  userId: 'd0000000-0000-4000-8000-00000000000d',
};
const FUTURE = new Date('2099-01-01T00:00:00Z');
const first = (value: unknown) => ({
  findFirst: jest.fn().mockResolvedValue(value),
  create: jest.fn(),
});

function world(over: Record<string, unknown> = {}) {
  const tx = {
    organizations: first({
      id: ACTOR.organizationId,
      type: 'school',
      is_active: true,
      archived_at: null,
    }),
    academic_programs: first({ id: 'programme' }),
    students: first({ profile_id: 'another-person' }),
    university_qualification_facts: first(null),
    university_qualification_policies: first({
      id: 'policy',
      codes: ['MATH-101'],
      effective_to: FUTURE,
    }),
    university_qualification_policy_drafts: first({
      id: 'draft',
      actor_id: ACTOR.userId,
    }),
    $executeRaw: jest.fn(),
    ...over,
  };
  const prisma = {
    $transaction: (run: (client: unknown) => unknown) => run(tx),
  };
  const approvers = {
    isNamedApprover: jest.fn(),
    requireNamedApprover: jest.fn().mockResolvedValue(undefined),
  };
  return {
    tx,
    facts: new QualificationFactsService(prisma as never, approvers),
    policies: new QualificationPoliciesService(prisma as never, approvers),
  };
}

const record = {
  intent_id: 'intent-1',
  reason: 'reason',
  evidence: ['ref'],
  programme_id: 'programme',
  subject_id: 'student',
  criterion: 'MATH-101',
  state: 'accepted' as const,
  effective_to: new Date('2098-01-01T00:00:00Z'),
  source_kind: 'transfer' as const,
  source_id: 'source',
  source_version: 1,
  passed: true,
  grade_state: 'published' as const,
};

const code = (value: string) => ({ response: { code: value } });

describe('qualification record refusals', () => {
  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterAll(() => jest.restoreAllMocks());

  it('never lets the drafter publish their own policy', async () => {
    const { policies, tx } = world({
      university_qualification_policies: first(null),
    });
    await expect(
      policies.publish(ACTOR, 'achievement', {
        intent_id: 'intent-1',
        reason: 'reason',
        evidence: ['ref'],
        draft_id: 'draft',
      }),
    ).rejects.toMatchObject(code('QUALIFICATION_SELF_APPROVAL_REFUSED'));
    expect(tx.university_qualification_policies.create).not.toHaveBeenCalled();
  });

  it.each([
    [
      'the subject is the person deciding',
      { students: first({ profile_id: ACTOR.userId }) },
      {},
      'QUALIFICATION_SELF_APPROVAL_REFUSED',
    ],
    [
      'no policy is in force',
      { university_qualification_policies: first(null) },
      {},
      'QUALIFICATION_POLICY_NOT_PUBLISHED',
    ],
    [
      'the code is not published',
      {},
      { criterion: 'PHYS-101' },
      'QUALIFICATION_CODE_NOT_PUBLISHED',
    ],
    [
      'an unpublished grade is accepted',
      {},
      { grade_state: 'unpublished' as const },
      'QUALIFICATION_ACHIEVEMENT_NOT_CURRENT',
    ],
  ])('refuses when %s', async (_name, over, change, expected) => {
    const { facts, tx } = world(over);
    await expect(
      facts.record(ACTOR, 'achievement', { ...record, ...change }),
    ).rejects.toMatchObject(code(expected));
    expect(tx.university_qualification_facts.create).not.toHaveBeenCalled();
  });

  it('withdraws a record after its policy lapsed and its subject left', async () => {
    const prior = {
      id: 'prior',
      version: 1,
      policy_id: 'policy',
      subject_person_id: 'another-person',
      rule_version: null,
      evidence_id: null,
    };
    // The audit chain has its own specs; here it only has to be asked.
    const audited = jest
      .spyOn(audit, 'writeAuditWithFact')
      .mockResolvedValue(undefined as never);
    const create = jest.fn().mockResolvedValue({ id: 'withdrawn' });
    const { facts, tx } = world({
      students: first(null),
      university_qualification_policies: first(null),
      university_qualification_facts: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce(prior),
        create,
      },
    });
    await expect(
      facts.record(ACTOR, 'achievement', {
        ...record,
        state: 'revoked',
        supersedes_id: 'prior',
      }),
    ).resolves.toMatchObject({ id: 'withdrawn' });
    expect(create.mock.calls[0][0].data).toMatchObject({
      state: 'revoked',
      version: 2,
      supersedes_id: 'prior',
      policy_id: 'policy',
    });
    expect(tx.students.findFirst).not.toHaveBeenCalled();
    expect(audited).toHaveBeenCalledTimes(1);
  });
});
