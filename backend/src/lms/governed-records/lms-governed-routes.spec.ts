/** Routes, request validation and the real authority binding. */
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { type RoleScopedRequest, RolesGuard } from '../../auth/roles.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { asPrisma, asTx } from '../../common/testing/prisma-double.spec-helper';
import { LmsLifecycleScope } from '../lms-lifecycle-scope.service';
import { LmsGovernedAuthorityService } from './lms-governed-authority';
import { LmsGovernedRecordsReadsController } from './lms-governed-records-reads.controller';
import { LmsGovernedRecordsReads } from './lms-governed-records-reads.service';
import { LmsGovernedRecordsController } from './lms-governed-records.controller';
import { LmsGovernedRecordsService } from './lms-governed-records.service';
import { GOVERNED } from './lms-governed-records.contract';
import {
  LmsGovernedPublishDto,
  LmsHoldDraftDto,
  LmsQuizProofDraftDto,
  LmsRetentionPlanDraftDto,
} from './lms-governed-records.dto';

const id = '00000000-0000-4000-8000-000000000001';
const request = new ExecutionContextHost([{}])
  .switchToHttp()
  .getRequest<RoleScopedRequest>();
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

/** The real authority service over a stand-in approver issuer. */
async function authorityOver(named: object) {
  const module = await Test.createTestingModule({
    providers: [
      LmsGovernedAuthorityService,
      { provide: NamedApproverService, useValue: named },
    ],
  }).compile();
  return module.get(LmsGovernedAuthorityService);
}

async function harness() {
  const scope = {
    resolve: jest.fn().mockResolvedValue(actor),
    teachingActor: jest.fn().mockResolvedValue(actor),
  };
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
  const module = await Test.createTestingModule({
    controllers: [
      LmsGovernedRecordsController,
      LmsGovernedRecordsReadsController,
    ],
    providers: [
      { provide: LmsLifecycleScope, useValue: scope },
      { provide: PrismaService, useValue: {} },
      { provide: NamedApproverService, useValue: {} },
      { provide: LmsGovernedRecordsService, useValue: records },
      { provide: LmsGovernedRecordsReads, useValue: reads },
    ],
  })
    // The handlers are called directly here; guards have their own specs.
    .overrideGuard(SupabaseGuard)
    .useValue({})
    .overrideGuard(RolesGuard)
    .useValue({})
    .compile();
  return {
    scope,
    records,
    reads,
    writes: module.get(LmsGovernedRecordsController),
    queries: module.get(LmsGovernedRecordsReadsController),
  };
}

describe('governed record routes', () => {
  it('route sentinel drafts: each family passes only its own fields, inside the resolved school', async () => {
    const h = await harness();
    await h.writes.draftHold(
      request,
      Object.assign(new LmsHoldDraftDto(), hold),
    );
    await h.writes.draftPlan(
      request,
      Object.assign(new LmsRetentionPlanDraftDto(), plan),
    );
    await h.writes.draftProof(
      request,
      Object.assign(new LmsQuizProofDraftDto(), proof),
    );
    expect(h.scope.teachingActor).toHaveBeenCalledWith(request, id);
    expect(h.records.draft.mock.calls).toMatchObject([
      [actor, 'discussion-holds', { payload: { contributionId: id } }],
      [actor, 'discussion-retention', { payload: { planKey: id } }],
      [actor, 'offline-quiz-proofs', { payload: { profileId: 'profile' } }],
    ]);
  });

  it('route sentinel publish and reads: every call carries the resolved actor', async () => {
    const h = await harness();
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
  it('authority sentinel: the issuer lists every governed family, and refuses an unlisted one', async () => {
    const named = new NamedApproverService(asPrisma({}), {
      user: { tenant_id: 'tenant' },
    });
    const authority = new LmsGovernedAuthorityService(named);
    for (const family of Object.values(GOVERNED))
      await expect(
        authority.requireNamedApprover(id, family.approver, 'person'),
      ).rejects.toMatchObject({
        response: { code: 'APPROVER_NOT_NAMED' },
      });
    await expect(
      authority.requireNamedApprover(id, 'lms.not_a_family', 'person'),
    ).rejects.toMatchObject({
      response: { code: 'APPROVER_FAMILY_UNKNOWN' },
    });
  });

  it('passes no time argument with the transaction', async () => {
    const named = { requireNamedApprover: jest.fn() };
    const authority = await authorityOver(named);
    const tx = asTx({});
    await authority.requireNamedApprover(id, 'family', 'person', tx);
    expect(named.requireNamedApprover).toHaveBeenCalledWith(
      id,
      'family',
      'person',
      tx,
    );
  });

  it('staff sentinel: a drafter is a live person of the tenant with authoring authority here', async () => {
    const authority = await authorityOver({});
    const tx = (person: unknown, roles: unknown[]) => {
      const profiles = { findFirst: jest.fn().mockResolvedValue(person) };
      return {
        profiles,
        access_grants: { findMany: jest.fn().mockResolvedValue(roles) },
        access_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
      };
    };
    const teacher = [{ role: 'teacher', organization_id: id }];
    const ask = (client: ReturnType<typeof tx>) =>
      authority.isCurrentStaff(asTx(client), 'tenant', id, 'person');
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
