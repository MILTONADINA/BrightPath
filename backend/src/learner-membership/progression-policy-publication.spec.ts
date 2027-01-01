import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { HttpException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { DomainException } from '../common/errors/domain.exception';
import { isProvenNoEffect } from '../common/errors/proven-no-effect-conflict.exception';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { ProgressionPolicyVersionsService } from './progression-policy-versions.service';
import {
  POLICY_APPROVE,
  POLICY_NAME_APPROVER,
  type ProgressionPolicyApproval,
  type ProgressionPolicyDraft,
} from './progression-policy-contract';
import { buildProgressionPolicyWorld } from './testing/progression-policy-world';
import { loadPolicyInForce } from './learner-membership-transition.helper';
import { approveProgressionPolicy } from './progression-policy-publication.helper';

const record = {
  reason_ref: 'school/decision-reason-1',
  evidence_ref: 'school/recorded-evidence-1',
  provenance_ref: 'school/evidence-source-1',
};

async function fixture() {
  const policy = buildProgressionPolicyWorld();
  const { world } = policy;
  world.prisma.tables.progression_policy_versions = [];
  const actor = {
    tenantId: world.ids.tenant,
    organizationId: world.ids.school,
    actorId: world.ids.decider,
  };
  const issuer = { ...actor, actorId: world.ids.reviewer };
  world.prisma.seed('profiles', {
    id: actor.actorId,
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
  });
  world.prisma.seed('access_grants', {
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
    principal_id: issuer.actorId,
    scope_kind: 'SCHOOL',
    role: null,
    operations: [POLICY_NAME_APPROVER],
    status: 'ACTIVE',
    effective_from: new Date('2020-01-01'),
    effective_to: null,
    granted_by: 'school-namer',
  });
  // A second person of the school, who approves what `actor` drafts.
  const second = policy.person();
  const approver = { ...actor, actorId: second.id };
  const module = await Test.createTestingModule({
    providers: [
      ProgressionPolicyVersionsService,
      NamedApproverService,
      { provide: PrismaService, useValue: world.prisma },
    ],
  }).compile();
  const contextId = ContextIdFactory.create();
  module.registerRequestByContextId(
    { user: { tenant_id: actor.tenantId } },
    contextId,
  );
  const service = await module.resolve(
    ProgressionPolicyVersionsService,
    contextId,
  );
  const db = module.get(PrismaService);
  let secondNamed = false;
  const nameSecond = () => {
    if (!secondNamed) policy.name(second);
    secondNamed = true;
  };
  const approve = (input: ProgressionPolicyApproval) => {
    nameSecond();
    return service.approve(approver, input);
  };
  const name = () =>
    service.nameApprover(issuer, {
      ...record,
      principal_id: actor.actorId,
      intent_id: randomUUID(),
      effective_from: new Date('2020-01-01'),
      effective_to: new Date('2040-01-01'),
    });
  const draftInput = (
    over: Partial<ProgressionPolicyDraft> = {},
  ): ProgressionPolicyDraft => ({
    ...record,
    intent_id: randomUUID(),
    effective_from: '2026-01-01',
    effective_to: null,
    rule_ref: 'school/progression/rules-v1',
    required_evidence: ['final_results'],
    notice_ref: 'school/notice-v1',
    appeal_ref: 'school/appeal-v1',
    ...over,
  });
  const draft = async (over: Partial<ProgressionPolicyDraft> = {}) => {
    const result = await service.draft(actor, draftInput(over));
    if (
      !result ||
      typeof result !== 'object' ||
      Array.isArray(result) ||
      typeof result.id !== 'string'
    )
      throw new Error('Missing draft id');
    return result.id;
  };
  return {
    world,
    policy,
    actor,
    approver,
    second,
    issuer,
    service,
    db,
    name,
    nameSecond,
    approve,
    draftInput,
    draft,
  };
}

describe('J165 governed progression policy publisher', () => {
  it('publishes and supersedes using a separately school-issued grant, retaining snapshots and exact decisions', async () => {
    const f = await fixture();
    await f.name();
    const v1 = await f.draft();
    const approval = {
      ...record,
      intent_id: randomUUID(),
      draft_id: v1,
      base_version_id: null,
    };
    const published = await f.approve(approval);
    const learner = f.world.addLearner();
    const decision = await f.world.decisions.record(
      f.actor.tenantId,
      f.actor.actorId,
      f.world.decisionDto(learner.learnerId, { policy_version_id: v1 }),
    );
    const v2 = await f.draft({ effective_from: '2027-06-01' });
    await f.approve({
      ...record,
      intent_id: randomUUID(),
      draft_id: v2,
      base_version_id: v1,
    });
    expect(f.world.prisma.rows('progression_policy_versions')).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: v1,
          status: 'superseded',
          effective_to: new Date('2027-06-01'),
        }),
        expect.objectContaining({ id: v2, status: 'approved' }),
      ]),
    );
    expect(f.world.prisma.rows('progression_decisions')[0]).toMatchObject({
      id: decision.id,
      policy_version_id: v1,
    });
    expect(await f.approve(approval)).toEqual(published);
    await expect(
      f.db.$transaction((tx) =>
        loadPolicyInForce(tx, f.actor, v1, new Date('2027-05-31')),
      ),
    ).resolves.toMatchObject({ id: v1 });
    await expect(
      f.db.$transaction((tx) =>
        loadPolicyInForce(tx, f.actor, v1, new Date('2027-06-01')),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.PROGRESSION_POLICY_NOT_CURRENT });
    expect(f.world.audits('progression.policy.approved')).toHaveLength(2);
    expect(f.world.prisma.rows('learner_memberships')).toHaveLength(2);
  });

  it('replays each first answer unchanged after a later approval superseded the version', async () => {
    const f = await fixture();
    await f.name();
    const body = f.draftInput();
    const drafted = await f.service.draft(f.actor, body);
    const [{ id: v1 }] = f.world.prisma.rows('progression_policy_versions');
    const approval = {
      ...record,
      intent_id: randomUUID(),
      draft_id: String(v1),
      base_version_id: null,
    };
    const published = await f.approve(approval);
    const v2 = await f.draft({ effective_from: '2027-01-01' });
    await f.approve({
      ...record,
      intent_id: randomUUID(),
      draft_id: v2,
      base_version_id: String(v1),
    });
    expect(f.world.prisma.rows('progression_policy_versions')[0]).toMatchObject(
      {
        status: 'superseded',
        effective_to: new Date('2027-01-01'),
      },
    );
    expect(drafted).toMatchObject({ status: 'draft', effective_to: null });
    expect(published).toMatchObject({
      status: 'approved',
      effective_to: null,
      record: { ...record, effective_to: null },
    });
    expect(await f.service.draft(f.actor, body)).toEqual(drafted);
    expect(await f.approve(approval)).toEqual(published);
  });

  it('replays the interval end as first answered after a supersession shortened it', async () => {
    const f = await fixture();
    await f.name();
    const body = f.draftInput({ effective_to: '2028-01-01' });
    const drafted = await f.service.draft(f.actor, body);
    const [{ id: v1 }] = f.world.prisma.rows('progression_policy_versions');
    const approval = {
      ...record,
      intent_id: randomUUID(),
      draft_id: String(v1),
      base_version_id: null,
    };
    const published = await f.approve(approval);
    const v2 = await f.draft({ effective_from: '2027-01-01' });
    await f.approve({
      ...record,
      intent_id: randomUUID(),
      draft_id: v2,
      base_version_id: String(v1),
    });
    expect(f.world.prisma.rows('progression_policy_versions')[0]).toMatchObject(
      {
        effective_to: new Date('2027-01-01'),
      },
    );
    expect(published).toMatchObject({
      effective_to: '2028-01-01',
      record: { ...record, effective_to: '2028-01-01' },
    });
    expect(await f.service.draft(f.actor, body)).toEqual(drafted);
    expect(await f.approve(approval)).toEqual(published);
  });

  it('grant check: refuses no grant, sibling school, self-issued grants, revoked grants and role-only authority', async () => {
    const f = await fixture();
    await expect(
      f.service.draft(f.actor, f.draftInput()),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_CAPABILITY_NOT_GRANTED,
    });
    await f.name();
    const grantId = f.world.prisma
      .rows('access_grants')
      .find(
        (g) =>
          Array.isArray(g.operations) && g.operations.includes(POLICY_APPROVE),
      )!.id;
    for (const patch of [
      { organization_id: f.world.ids.sibling },
      { granted_by: f.actor.actorId },
      { role: 'school_administrator' },
      { parent_grant_id: null },
      { effective_to: new Date('2000-01-01') },
    ]) {
      const grant = f.world.prisma
        .rows('access_grants')
        .find((g) => g.id === grantId)!;
      const original = { ...grant };
      Object.assign(grant, patch);
      await expect(
        f.service.draft(f.actor, f.draftInput()),
      ).rejects.toMatchObject({
        code: ErrorCode.PROGRESSION_CAPABILITY_NOT_GRANTED,
      });
      Object.assign(
        f.world.prisma.rows('access_grants').find((g) => g.id === grantId)!,
        original,
      );
      await expect(f.service.list(f.actor)).resolves.toMatchObject({
        data: [],
      });
    }
    f.world.prisma.seed('access_grant_revocations', {
      tenant_id: f.actor.tenantId,
      organization_id: f.actor.organizationId,
      grant_id: grantId,
    });
    await expect(
      f.service.draft(f.actor, f.draftInput()),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_CAPABILITY_NOT_GRANTED,
    });
    expect(f.world.prisma.rows('progression_policy_versions')).toHaveLength(0);
  });

  it('school naming path refuses self-grant and unnamed issuers and replays one grant', async () => {
    const f = await fixture();
    const input = {
      ...record,
      principal_id: f.actor.actorId,
      intent_id: randomUUID(),
      effective_from: new Date('2020-01-01'),
      effective_to: new Date('2040-01-01'),
    };
    const id = await f.service.nameApprover(f.issuer, input);
    expect(await f.service.nameApprover(f.issuer, input)).toBe(id);
    await expect(
      f.service.nameApprover(f.issuer, {
        ...input,
        principal_id: f.issuer.actorId,
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_CAPABILITY_NOT_GRANTED,
    });
    await expect(
      f.service.nameApprover(f.actor, {
        ...input,
        principal_id: f.issuer.actorId,
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_CAPABILITY_NOT_GRANTED,
    });
    expect(f.world.audits('progression.policy.approver.issued')).toHaveLength(
      1,
    );
  });

  it('rejects stale base, reused intent and invalid school terms without partial supersession', async () => {
    const f = await fixture();
    await f.name();
    const first = await f.draft();
    await f.approve({
      ...record,
      intent_id: randomUUID(),
      draft_id: first,
      base_version_id: null,
    });
    const next = await f.draft({ effective_from: '2027-01-01' });
    await expect(
      f.approve({
        ...record,
        intent_id: randomUUID(),
        draft_id: next,
        base_version_id: null,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.PROGRESSION_POLICY_NOT_CURRENT });
    const body = f.draftInput();
    await f.service.draft(f.actor, body);
    await expect(
      f.service.draft(f.actor, { ...body, rule_ref: 'other-rule' }),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
    await expect(
      f.service.draft(f.actor, f.draftInput({ appeal_ref: '' })),
    ).rejects.toThrow('School policy facts');
    expect(f.world.prisma.rows('progression_policy_versions')[0].status).toBe(
      'approved',
    );
  });

  it('interval rule: rejects a policy intersecting retained historical intervals and rolls back', async () => {
    const f = await fixture();
    await f.name();
    f.world.prisma.seed('progression_policy_versions', {
      tenant_id: f.actor.tenantId,
      organization_id: f.actor.organizationId,
      version: 1,
      status: 'superseded',
      effective_from: new Date('2026-01-01'),
      effective_to: new Date('2027-01-01'),
    });
    const draft = await f.draft({
      effective_from: '2026-06-01',
      effective_to: '2027-06-01',
    });
    await expect(
      f.approve({
        ...record,
        intent_id: randomUUID(),
        draft_id: draft,
        base_version_id: null,
      }),
    ).rejects.toThrow('intervals overlap');
    expect(f.world.prisma.rows('progression_policy_versions')[1].status).toBe(
      'draft',
    );
    expect(f.world.audits('progression.policy.approved')).toHaveLength(0);
  });

  it('batch revalidation: visibly fails the stale policy item, completes the other and replays completed outcomes', async () => {
    const f = await fixture();
    await f.name();
    const v1 = await f.draft();
    await f.approve({
      ...record,
      intent_id: randomUUID(),
      draft_id: v1,
      base_version_id: null,
    });
    const a = f.world.addLearner();
    const old = await f.world.decisions.record(
      f.actor.tenantId,
      f.actor.actorId,
      f.world.decisionDto(a.learnerId, {
        policy_version_id: v1,
        apply_mode: 'batch',
      }),
    );
    const v2 = await f.draft({ effective_from: '2027-01-01' });
    await f.approve({
      ...record,
      intent_id: randomUUID(),
      draft_id: v2,
      base_version_id: v1,
    });
    const b = f.world.addLearner();
    const fresh = await f.world.decisions.record(
      f.actor.tenantId,
      f.actor.actorId,
      f.world.decisionDto(b.learnerId, {
        policy_version_id: v2,
        apply_mode: 'batch',
      }),
    );
    const body = {
      intent_id: randomUUID(),
      items: [old, fresh].map((d) => ({
        decision_id: d.id,
        item_intent_id: randomUUID(),
      })),
    };
    const result = await f.world.batches.create(
      f.actor.tenantId,
      f.actor.actorId,
      body,
    );
    expect(result.status).toBe('completed_with_failures');
    expect(result.items.map((i) => [i.outcome, i.outcome_reason])).toEqual([
      ['failed', 'stale_policy'],
      ['succeeded', null],
    ]);
    expect(f.world.prisma.rows('progression_decisions')[0]).toMatchObject({
      id: old.id,
      policy_version_id: v1,
      status: 'approved',
    });
    expect(f.world.activeMemberships(a.learnerId)[0].id).toBe(a.membershipId);
    expect(
      await f.world.batches.create(f.actor.tenantId, f.actor.actorId, body),
    ).toEqual(result);
  });

  it('batch rechecks missing or contested policy evidence instead of treating approval as a substitute', async () => {
    const f = await fixture();
    await f.name();
    const policyId = await f.draft();
    await f.approve({
      ...record,
      intent_id: randomUUID(),
      draft_id: policyId,
      base_version_id: null,
    });
    const items = [];
    for (const evidence of [
      null,
      [null, {}, { key: 'final_results', state: 'contested' }],
    ]) {
      const learner = f.world.addLearner();
      const decision = await f.world.decisions.record(
        f.actor.tenantId,
        f.actor.actorId,
        f.world.decisionDto(learner.learnerId, {
          policy_version_id: policyId,
          apply_mode: 'batch',
        }),
      );
      const row = f.world.prisma
        .rows('progression_decisions')
        .find((d) => d.id === decision.id)!;
      row.evidence_components = evidence;
      items.push({ decision_id: decision.id, item_intent_id: randomUUID() });
    }
    const result = await f.world.batches.create(
      f.actor.tenantId,
      f.actor.actorId,
      { intent_id: randomUUID(), items },
    );
    expect(result.items.map((item) => item.outcome_reason)).toEqual([
      'evidence_incomplete',
      'evidence_incomplete',
    ]);
    expect(result.counts.failed).toBe(2);
    expect(f.world.prisma.rows('learner_memberships')).toHaveLength(2);
  });

  it('paginates school policy versions and rejects invalid bounds', async () => {
    const f = await fixture();
    await f.name();
    await f.draft();
    await f.draft({ rule_ref: 'school/second-rule' });
    const first = await f.service.list(f.actor, 1);
    expect(first.data).toHaveLength(1);
    expect(first).toMatchObject({ next_cursor: 1, complete: false });
    expect(await f.service.list(f.actor, 100, 1)).toMatchObject({
      next_cursor: null,
      complete: true,
    });
    expect((await f.service.list(f.actor)).data).toHaveLength(2);
    for (const [limit, after] of [
      [0, 0],
      [101, 0],
      [1.5, 0],
      [1, -1],
      [1, 0.5],
    ]) {
      await expect(f.service.list(f.actor, limit, after)).rejects.toThrow(
        'Invalid policy page',
      );
    }
  });

  it('rejects missing, already-approved, premature and unscoped drafts', async () => {
    const f = await fixture();
    await f.name();
    await expect(
      f.approve({
        ...record,
        intent_id: randomUUID(),
        draft_id: randomUUID(),
        base_version_id: null,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.PROGRESSION_RESOURCE_NOT_FOUND });
    const first = await f.draft();
    await f.approve({
      ...record,
      intent_id: randomUUID(),
      draft_id: first,
      base_version_id: null,
    });
    await expect(
      f.approve({
        ...record,
        intent_id: randomUUID(),
        draft_id: first,
        base_version_id: null,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.PROGRESSION_POLICY_NOT_CURRENT });
    const earlier = await f.draft({ effective_from: '2025-01-01' });
    await expect(
      f.approve({
        ...record,
        intent_id: randomUUID(),
        draft_id: earlier,
        base_version_id: first,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.PROGRESSION_POLICY_NOT_CURRENT });
    await expect(
      f.service.draft({ ...f.actor, tenantId: randomUUID() }, f.draftInput()),
    ).rejects.toThrow('Not found');
  });

  it('fails closed if a draft compare-and-set loses', async () => {
    const f = await fixture();
    const txModule = await Test.createTestingModule({
      providers: [
        {
          provide: PrismaService,
          useValue: {
            progression_policy_versions: {
              findFirst: jest
                .fn()
                .mockResolvedValueOnce({
                  id: 'draft-1',
                  version: 1,
                  status: 'draft',
                  notice_ref: 'notice',
                  appeal_ref: 'appeal',
                  effective_from: new Date('2026-01-01'),
                  effective_to: null,
                })
                .mockResolvedValue(null),
              updateMany: jest.fn().mockResolvedValue({ count: 0 }),
            },
          },
        },
      ],
    }).compile();
    await expect(
      approveProgressionPolicy(txModule.get(PrismaService), f.actor, {
        ...record,
        intent_id: randomUUID(),
        draft_id: 'draft-1',
        base_version_id: null,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.PROGRESSION_POLICY_NOT_CURRENT });
  });

  it('requires complete grant provenance and valid naming intent, grantee and window', async () => {
    const f = await fixture();
    await f.name();
    const originalEvents = f.world.prisma.tables.access_grant_events;
    f.world.prisma.tables.access_grant_events = [];
    await expect(f.draft()).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_CAPABILITY_NOT_GRANTED,
    });
    f.world.prisma.tables.access_grant_events = originalEvents;
    const parent = f.world.prisma.rows('access_grants')[0];
    parent.operations = ['another-operation'];
    await expect(f.draft()).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_CAPABILITY_NOT_GRANTED,
    });
    f.world.prisma.rows('access_grants')[0].operations = [POLICY_NAME_APPROVER];
    const input = {
      ...record,
      principal_id: f.actor.actorId,
      intent_id: randomUUID(),
      effective_from: new Date('2020-01-01'),
      effective_to: new Date('2040-01-01'),
    };
    await f.service.nameApprover(f.issuer, input);
    await expect(
      f.service.nameApprover(f.issuer, {
        ...input,
        effective_to: new Date('2039-01-01'),
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
    await expect(
      f.service.nameApprover(f.issuer, {
        ...input,
        intent_id: randomUUID(),
        principal_id: randomUUID(),
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_CAPABILITY_NOT_GRANTED,
    });
    await expect(
      f.service.nameApprover(f.issuer, {
        ...input,
        effective_to: input.effective_from,
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_CAPABILITY_NOT_GRANTED,
    });
  });

  it('records school reason/evidence provenance and exact windows atomically for naming, drafting and approval', async () => {
    const f = await fixture();
    const grantId = await f.name();
    const id = await f.draft({ effective_to: '2027-01-01' });
    const input = {
      ...record,
      intent_id: randomUUID(),
      draft_id: id,
      base_version_id: null,
    };
    await f.approve(input);
    for (const [action, userId] of [
      ['progression.policy.drafted', f.actor.actorId],
      ['progression.policy.approved', f.approver.actorId],
    ]) {
      expect(f.world.audits(action)[0]).toMatchObject({
        user_id: userId,
        resource_id: id,
        changes: {
          ...record,
          effective_from: '2026-01-01',
          effective_to: '2027-01-01',
        },
      });
    }
    expect(
      f.world.audits('progression.policy.approver.issued')[0],
    ).toMatchObject({
      user_id: f.issuer.actorId,
      resource_id: grantId,
      changes: {
        ...record,
        principal_id: f.actor.actorId,
        effective_from: '2020-01-01T00:00:00.000Z',
        effective_to: '2040-01-01T00:00:00.000Z',
      },
    });
    expect(f.world.prisma.rows('access_grant_events')[0]).toMatchObject({
      reason: JSON.stringify(record),
    });
    const intents = f.world.prisma.rows('progression_policy_intents');
    expect(intents).toEqual(
      expect.arrayContaining(
        [
          ['draft', f.actor.actorId],
          ['approve', f.approver.actorId],
        ].map(([operation, actorId]) =>
          expect.objectContaining({
            operation,
            actor_id: actorId,
            version_id: id,
            answered_effective_to: new Date('2027-01-01'),
          }),
        ),
      ),
    );
    // No response snapshot, so no status is held in JSON.
    for (const intent of intents) expect(intent).not.toHaveProperty('result');
    expect(await f.approve(input)).toMatchObject({
      record: {
        ...record,
        effective_from: '2026-01-01',
        effective_to: '2027-01-01',
      },
    });
    await expect(
      f.approve({
        ...input,
        provenance_ref: 'school/other-source',
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
    const naming = {
      ...record,
      principal_id: f.actor.actorId,
      intent_id: randomUUID(),
      effective_from: new Date('2020-01-01'),
      effective_to: new Date('2040-01-01'),
    };
    await f.service.nameApprover(f.issuer, naming);
    await expect(
      f.service.nameApprover(f.issuer, {
        ...naming,
        evidence_ref: 'school/other-evidence',
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
    expect(f.world.audits('progression.policy.approved')).toHaveLength(1);
  });

  it('record check: refuses absent or invalid school references on every authoring path without effects', async () => {
    const f = await fixture();
    await f.name();
    for (const invalid of ['', ' ', 'x'.repeat(201)]) {
      await expect(f.draft({ evidence_ref: invalid })).rejects.toThrow(
        'School decision record references',
      );
      await expect(
        f.service.approve(f.actor, {
          ...record,
          provenance_ref: invalid,
          intent_id: randomUUID(),
          draft_id: randomUUID(),
          base_version_id: null,
        }),
      ).rejects.toThrow('School decision record references');
      await expect(
        f.service.nameApprover(f.issuer, {
          ...record,
          reason_ref: invalid,
          principal_id: f.actor.actorId,
          intent_id: randomUUID(),
          effective_from: new Date('2020-01-01'),
          effective_to: new Date('2040-01-01'),
        }),
      ).rejects.toThrow('School decision record references');
    }
    await expect(
      f.draft({
        reason_ref: 'r'.repeat(200),
        evidence_ref: 'e'.repeat(200),
        provenance_ref: 'p'.repeat(200),
      }),
    ).rejects.toThrow('School decision record references');
    // References are retained as supplied, never promoted to verification claims.
    expect(f.world.prisma.rows('progression_policy_versions')).toHaveLength(0);
    expect(f.world.prisma.rows('access_grants')).toHaveLength(2);
    expect(f.world.prisma.rows('progression_policy_intents')).toHaveLength(0);
  });

  it('issuer provenance check: refuses approval authority descended from a self-appointed school namer', async () => {
    const f = await fixture();
    await f.name();
    f.world.prisma.rows('access_grants')[0].granted_by = f.issuer.actorId;
    await expect(f.draft()).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_CAPABILITY_NOT_GRANTED,
    });
    expect(f.world.prisma.rows('progression_policy_versions')).toHaveLength(0);
  });

  it('rolls back naming record, grant and event when the audit write fails', async () => {
    const f = await fixture();
    f.world.prisma.beforeCreate = (table) => {
      if (table === 'audit_logs') throw new Error('audit unavailable');
    };
    await expect(f.name()).rejects.toThrow('audit unavailable');
    expect(f.world.prisma.rows('access_grants')).toHaveLength(1);
    expect(f.world.prisma.rows('access_grant_events')).toHaveLength(0);
  });

  it('rolls back version, audit and intent together on audit failure', async () => {
    const f = await fixture();
    await f.name();
    f.world.prisma.beforeCreate = (table) => {
      if (table === 'audit_logs') throw new Error('audit unavailable');
    };
    await expect(f.draft()).rejects.toThrow('audit unavailable');
    expect(f.world.prisma.rows('progression_policy_versions')).toHaveLength(0);
    expect(f.world.prisma.rows('progression_policy_intents')).toHaveLength(0);
  });

  const approvalOf = (draftId: string): ProgressionPolicyApproval => ({
    ...record,
    intent_id: randomUUID(),
    draft_id: draftId,
    base_version_id: null,
  });

  /** A refusal's code, and whether it releases the Idempotency-Key. */
  async function refusal(work: Promise<unknown>) {
    const error: unknown = await work.then(
      () => undefined,
      (thrown: unknown) => thrown,
    );
    const code =
      error instanceof DomainException
        ? error.code
        : error instanceof HttpException
          ? error.getResponse()
          : error;
    return { code, provenNoEffect: isProvenNoEffect(error) };
  }

  const refused = (code: string) => ({
    code: expect.objectContaining({ code }),
    provenNoEffect: true,
  });

  it('records the drafter and refuses approval by that drafter, even when the school also named them', async () => {
    const f = await fixture();
    await f.name();
    const id = await f.draft();
    expect(f.world.prisma.rows('progression_policy_versions')[0]).toMatchObject(
      { drafted_by: f.actor.actorId },
    );
    const { tenantId, organizationId, actorId } = f.actor;
    f.policy.name(f.policy.person(tenantId, organizationId, actorId));
    expect(await refusal(f.service.approve(f.actor, approvalOf(id)))).toEqual(
      refused('APPROVER_OWN_WORK'),
    );
    expect(f.world.prisma.rows('progression_policy_versions')[0]).toMatchObject(
      { status: 'draft' },
    );
    expect(f.world.audits('progression.policy.approved')).toHaveLength(0);
  });

  it('refuses a draft with no recorded drafter', async () => {
    const f = await fixture();
    const row = f.world.prisma.seed('progression_policy_versions', {
      tenant_id: f.actor.tenantId,
      organization_id: f.actor.organizationId,
      version: 1,
      status: 'draft',
      programme_type: 'school_level',
      effective_from: new Date('2026-01-01'),
      effective_to: null,
      notice_ref: 'school/notice-v1',
      appeal_ref: 'school/appeal-v1',
      drafted_by: null,
    });
    expect(await refusal(f.approve(approvalOf(String(row.id))))).toEqual(
      refused('APPROVER_WORK_AUTHOR_UNKNOWN'),
    );
    expect(row.status).toBe('draft');
  });

  it('answers not named yet, then not named, and grants nothing to the drafting grant', async () => {
    const f = await fixture();
    await f.name();
    const id = await f.draft();
    const bySecond = () => f.service.approve(f.approver, approvalOf(id));
    expect(await refusal(bySecond())).toEqual(
      refused('APPROVER_NOT_NAMED_YET'),
    );
    // A person who is not named learns nothing about which drafts exist.
    expect(
      await refusal(f.service.approve(f.approver, approvalOf(randomUUID()))),
    ).toEqual(refused('APPROVER_NOT_NAMED_YET'));
    f.policy.name(f.policy.person());
    expect(await refusal(bySecond())).toEqual(refused('APPROVER_NOT_NAMED'));
    const { tenantId, organizationId, actorId } = f.actor;
    f.policy.name(f.policy.person(tenantId, organizationId, actorId));
    expect(await refusal(f.service.approve(f.actor, approvalOf(id)))).toEqual(
      refused('APPROVER_OWN_WORK'),
    );
    expect(f.world.audits('progression.policy.approved')).toHaveLength(0);
  });

  it('marks every coded refusal of the lifecycle as having had no effect', async () => {
    const f = await fixture();
    expect(
      await refusal(f.service.draft(f.actor, f.draftInput())),
    ).toMatchObject({
      code: ErrorCode.PROGRESSION_CAPABILITY_NOT_GRANTED,
      provenNoEffect: true,
    });
    await f.name();
    expect(
      await refusal(f.service.draft(f.actor, f.draftInput({ appeal_ref: '' }))),
    ).toMatchObject({ provenNoEffect: true });
    const id = await f.draft();
    await f.approve(approvalOf(id));
    expect(await refusal(f.approve(approvalOf(id)))).toMatchObject({
      code: ErrorCode.PROGRESSION_POLICY_NOT_CURRENT,
      provenNoEffect: true,
    });
    expect(await refusal(f.approve(approvalOf(randomUUID())))).toMatchObject({
      code: ErrorCode.PROGRESSION_RESOURCE_NOT_FOUND,
      provenNoEffect: true,
    });
  });

  it('reads one version of the school and nothing else', async () => {
    const f = await fixture();
    await f.name();
    const id = await f.draft();
    await expect(f.service.read(f.actor, id)).resolves.toMatchObject({
      id,
      version: 1,
      status: 'draft',
    });
    await expect(f.service.read(f.actor, randomUUID())).rejects.toMatchObject({
      code: ErrorCode.PROGRESSION_RESOURCE_NOT_FOUND,
    });
  });
});
