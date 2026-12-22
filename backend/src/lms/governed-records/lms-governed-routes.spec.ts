/** Routes, request validation and the real authority binding. */
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { asPrisma } from '../../common/testing/prisma-double.spec-helper';
import { LmsGovernedAuthorityService } from './lms-governed-authority';
import { LmsGovernedRecordsReadsController } from './lms-governed-records-reads.controller';
import { LmsGovernedRecordsController } from './lms-governed-records.controller';
import { GOVERNED } from './lms-governed-records.contract';
import {
  LmsGovernedPublishDto,
  LmsHoldDraftDto,
  LmsQuizProofDraftDto,
  LmsRetentionPlanDraftDto,
} from './lms-governed-records.dto';

const id = '00000000-0000-4000-8000-000000000001';
const request = {} as never;
const actor = { tenantId: 'tenant', schoolId: id, personId: 'person' };
const draft = {
  schoolId: id,
  intentId: 'intent',
  baseVersion: 0,
  reason: 'School review',
  evidenceRef: 'evidence',
};
const hold = { ...draft, action: 'place', contributionId: id, holdRef: 'case' };
const plan = {
  ...draft,
  action: 'approve',
  planKey: id,
  policyRef: 'policy-v1',
  items: [{ kind: 'contribution', contributionId: id }],
};
const proof = {
  ...draft,
  action: 'record',
  profileId: 'profile',
  proofKind: 'anti_replay',
  receiptRef: 'receipt',
};

function harness() {
  const scope = { resolve: jest.fn().mockResolvedValue(actor) };
  const records = {
    draft: jest.fn().mockResolvedValue({}),
    publish: jest.fn().mockResolvedValue({}),
  };
  const reads = {
    draft: jest.fn().mockResolvedValue({}),
    current: jest.fn().mockResolvedValue({}),
    history: jest.fn().mockResolvedValue([]),
    exact: jest.fn().mockResolvedValue({}),
  };
  return {
    scope,
    records,
    reads,
    writes: new LmsGovernedRecordsController(scope as never, records as never),
    queries: new LmsGovernedRecordsReadsController(
      scope as never,
      reads as never,
    ),
  };
}

describe('governed record routes', () => {
  it('route sentinel drafts: each family passes only its own fields, inside the resolved school', async () => {
    const h = harness();
    await h.writes.draftHold(request, hold as never);
    await h.writes.draftPlan(request, plan as never);
    await h.writes.draftProof(request, proof as never);
    expect(h.scope.resolve).toHaveBeenCalledWith(request, id);
    expect(h.records.draft.mock.calls).toMatchObject([
      [actor, 'discussion-holds', { payload: { contributionId: id } }],
      [actor, 'discussion-retention', { payload: { planKey: id } }],
      [actor, 'offline-quiz-proofs', { payload: { profileId: 'profile' } }],
    ]);
  });

  it('route sentinel publish and reads: every call carries the resolved actor', async () => {
    const h = harness();
    await h.writes.publish(request, 'discussion-holds', 'draft', {
      schoolId: id,
      intentId: 'p',
    });
    const query = { schoolId: id };
    await h.queries.draft(request, 'discussion-holds', 'draft', query);
    await h.queries.current(request, 'discussion-holds', 'chain', query);
    await h.queries.history(request, 'discussion-holds', 'chain', query);
    await h.queries.version(request, 'discussion-holds', 'chain', 2, query);
    expect(h.records.publish).toHaveBeenCalledWith(
      actor,
      'discussion-holds',
      'draft',
      { intentId: 'p' },
    );
    expect(h.reads.draft).toHaveBeenCalledWith(
      actor,
      'discussion-holds',
      'draft',
    );
    expect(h.reads.current).toHaveBeenCalledWith(
      actor,
      'discussion-holds',
      'chain',
    );
    expect(h.reads.history).toHaveBeenCalledWith(
      actor,
      'discussion-holds',
      'chain',
      query,
    );
    expect(h.reads.exact).toHaveBeenCalledWith(
      actor,
      'discussion-holds',
      'chain',
      2,
    );
  });
});

describe('governed record requests', () => {
  const pipe = new BrightPathValidationPipe();
  const check = (metatype: new () => object, value: unknown) =>
    pipe.transform(value, { type: 'body', metatype });

  it.each([
    [LmsHoldDraftDto, hold, { action: 'approve' }],
    [LmsRetentionPlanDraftDto, plan, { items: [] }],
    [LmsRetentionPlanDraftDto, plan, { items: [{ kind: 'post' }] }],
    [LmsRetentionPlanDraftDto, plan, { retentionDays: 30 }],
    [LmsQuizProofDraftDto, proof, { proofKind: 'trust_me' }],
    [LmsGovernedPublishDto, { schoolId: id, intentId: 'p' }, { intentId: '' }],
  ])('%p accepts its own shape and refuses %j', async (dto, good, bad) => {
    await expect(check(dto, good)).resolves.toBeInstanceOf(dto);
    await expect(
      check(dto, { ...good, ...(bad as object) }),
    ).rejects.toBeDefined();
  });
});

describe('governed publication window', () => {
  it('reads an end date as a date', async () => {
    await expect(
      new BrightPathValidationPipe().transform(
        { schoolId: id, intentId: 'p', effectiveUntil: '2999-01-01' },
        { type: 'body', metatype: LmsGovernedPublishDto },
      ),
    ).resolves.toMatchObject({
      effectiveUntil: new Date('2999-01-01T00:00:00Z'),
    });
  });
});

describe('governed authority binding', () => {
  it('authority sentinel: the issuer refuses every governed family until it lists it', async () => {
    const named = new NamedApproverService(asPrisma({}), {
      user: { tenant_id: 'tenant' },
    });
    const authority = new LmsGovernedAuthorityService(named);
    for (const family of Object.values(GOVERNED))
      await expect(
        authority.requireNamedApprover(id, family.approver, 'person'),
      ).rejects.toMatchObject({
        response: { code: 'APPROVER_FAMILY_UNKNOWN' },
      });
  });

  it('passes no time argument with the transaction', async () => {
    const named = { requireNamedApprover: jest.fn() };
    const authority = new LmsGovernedAuthorityService(named as never);
    const tx = {} as never;
    await authority.requireNamedApprover(id, 'family', 'person', tx);
    expect(named.requireNamedApprover).toHaveBeenCalledWith(
      id,
      'family',
      'person',
      undefined,
      tx,
    );
  });

  it('staff sentinel: a drafter is a live person of the tenant with authoring authority here', async () => {
    const authority = new LmsGovernedAuthorityService({} as never);
    const tx = (person: unknown, roles: unknown[]) => {
      const profiles = { findFirst: jest.fn().mockResolvedValue(person) };
      return {
        profiles,
        user_roles: { findMany: jest.fn().mockResolvedValue(roles) },
      };
    };
    const teacher = [{ role: 'teacher', organization_id: id }];
    const ask = (client: ReturnType<typeof tx>) =>
      authority.isCurrentStaff(client as never, 'tenant', id, 'person');
    const live = tx({ id: 'person' }, teacher);
    await expect(ask(live)).resolves.toBe(true);
    expect(live.profiles.findFirst.mock.calls[0]).toMatchObject([
      {
        where: {
          tenant_id: 'tenant',
          id: 'person',
          status: 'active',
          archived_at: null,
        },
      },
    ]);
    await expect(ask(tx(null, teacher))).resolves.toBe(false);
    await expect(ask(tx({ id: 'person' }, []))).resolves.toBe(false);
  });
});
