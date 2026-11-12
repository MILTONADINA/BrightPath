import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ErrorCode } from '../common/errors/error-codes';
import {
  policyForTransition,
  TERTIARY_POLICY_KINDS,
  TERTIARY_STANDALONE_IDS,
  TERTIARY_TRANSITIONS,
  validateReconciliationCoverage,
  type TertiaryPolicyKind,
  type TertiaryProfile,
  type TertiaryTransition,
} from './tertiary-policy.helper';
import { requireTransitionPolicies } from './tertiary-policy-store.helper';
import { TertiaryPolicyService } from './tertiary-policy.service';
import {
  POLICY_BODIES,
  SCHOOL,
  SIBLING_SCHOOL,
  FOREIGN_SCHOOL,
  actorFor,
  makeWorld,
} from './tertiary.spec-helper';

const refusal = (code: ErrorCode) => ({ response: { code } });

function profileWith(kinds: readonly TertiaryPolicyKind[]): TertiaryProfile {
  return Object.fromEntries(
    kinds.map((k) => [
      k,
      { id: `id-${k}`, version_no: 1, status: 'published', body: {} },
    ]),
  ) as TertiaryProfile;
}

describe('FR-001 / US-84.1 BP-BLUEPRINT-0544-001: policy-bound lifecycle contracts', () => {
  // The seven policies the spec names, each with a transition that depends on it.
  const DEPENDENT: Array<[TertiaryPolicyKind, TertiaryTransition]> = [
    ['qualification', 'admission.review'],
    ['programme', 'enrolment.commit'],
    ['grading', 'award.classify'],
    ['award', 'award.record'],
    ['fee', 'enrolment.commit'],
    ['accommodation', 'enrolment.commit'],
    ['examination', 'progression.standing'],
  ];

  it.each(DEPENDENT)(
    'FR-001: omitting the %s policy refuses %s naming exactly that policy',
    (omitted, transition) => {
      const needed = TERTIARY_TRANSITIONS[transition];
      const profile = profileWith(needed.filter((k) => k !== omitted));
      expect(policyForTransition(transition, profile)).toEqual({
        ok: false,
        reason: 'missing',
        policy: omitted,
      });
    },
  );

  it('FR-001: a supplied version that is no longer current is stale and names the policy', () => {
    const profile = profileWith(TERTIARY_TRANSITIONS['admission.review']);
    expect(
      policyForTransition('admission.review', profile, {
        qualification: 'older-id',
      }),
    ).toEqual({ ok: false, reason: 'stale', policy: 'qualification' });
  });

  it('FR-001: a superseded policy is never a replacement for a missing one', () => {
    const profile = profileWith([]);
    profile.award = { id: 'x', version_no: 1, status: 'superseded', body: {} };
    expect(policyForTransition('award.record', profile)).toMatchObject({
      ok: false,
      reason: 'missing',
      policy: 'award',
    });
  });

  it('FR-001: every policy kind is required by at least one transition (no unused kind)', () => {
    const used = new Set(Object.values(TERTIARY_TRANSITIONS).flat());
    for (const kind of TERTIARY_POLICY_KINDS) expect(used.has(kind)).toBe(true);
  });

  it('US-84.1: removing a standalone admission, enrolment or progression id fails coverage validation', () => {
    const register = readFileSync(
      join(
        __dirname,
        '..',
        '..',
        '..',
        'docs',
        'product',
        'PRODUCT_REQUIREMENT_REGISTER.csv',
      ),
      'utf8',
    );
    const ids = Object.values(TERTIARY_STANDALONE_IDS);
    // The real register keeps all three outcomes traceable.
    expect(
      validateReconciliationCoverage(ids.filter((id) => register.includes(id))),
    ).toEqual({
      ok: true,
      missing: [],
    });
    for (const removed of ids) {
      const verdict = validateReconciliationCoverage(
        ids.filter((id) => id !== removed),
      );
      expect(verdict).toEqual({ ok: false, missing: [removed] });
    }
  });

  describe('wired through the policy service and the transition guard', () => {
    it('FR-001: the transition guard refuses naming the policy, audits the refusal by code, and writes nothing else', async () => {
      const w = makeWorld();
      w.seedPolicies(['qualification']);
      await expect(
        requireTransitionPolicies(
          { prisma: w.prisma, audit: w.audit },
          w.ctx,
          'admission.review',
        ),
      ).rejects.toMatchObject({
        ...refusal(ErrorCode.TERTIARY_POLICY_MISSING),
        response: {
          code: ErrorCode.TERTIARY_POLICY_MISSING,
          details: { policy: 'programme' },
        },
      });
      expect(w.db.auditCalls).toHaveLength(1);
      expect(w.db.auditCalls[0].opts).toEqual({ failClosed: true });
      expect(JSON.stringify(w.db.auditCalls[0].params)).toContain(
        'missing:programme',
      );
    });

    it('FR-001: a stale supplied version refuses with TERTIARY.POLICY.STALE naming the policy', async () => {
      const w = makeWorld();
      w.seedPolicies(['qualification', 'programme']);
      await expect(
        requireTransitionPolicies(
          { prisma: w.prisma, audit: w.audit },
          w.ctx,
          'admission.review',
          {
            programme: 'not-the-current-version',
          },
        ),
      ).rejects.toMatchObject({
        response: {
          code: ErrorCode.TERTIARY_POLICY_STALE,
          details: { policy: 'programme' },
        },
      });
    });

    it('FR-001: a policy published for another school never satisfies this school', async () => {
      const w = makeWorld();
      w.db.seed('tertiary_policy_versions', {
        tenant_id: w.ctx.tenantId,
        organization_id: SIBLING_SCHOOL,
        policy_kind: 'award',
        version_no: 1,
        status: 'published',
        body: POLICY_BODIES.award,
        published_by: w.ctx.actorId,
        intent_id: 'intent-sibling-award',
      });
      await expect(
        requireTransitionPolicies(
          { prisma: w.prisma, audit: w.audit },
          w.ctx,
          'award.record',
        ),
      ).rejects.toMatchObject(refusal(ErrorCode.TERTIARY_POLICY_MISSING));
    });

    it('FR-001: publishing validates the body, versions it and supersedes the previous one', async () => {
      const w = makeWorld();
      const service = new TertiaryPolicyService(w.prisma, w.audit as never);
      const intent = (n: number) => `intent-policy-publish-${n}`;
      await expect(
        service.publish(w.actor, {
          organization_id: SCHOOL,
          policy_kind: 'award',
          body: { scale_version: 'only-this' },
          intent_id: intent(0),
        }),
      ).rejects.toMatchObject(refusal(ErrorCode.TERTIARY_POLICY_INVALID));
      expect(w.db.rows('tertiary_policy_versions')).toHaveLength(0);

      const first = await service.publish(w.actor, {
        organization_id: SCHOOL,
        policy_kind: 'award',
        body: POLICY_BODIES.award,
        intent_id: intent(1),
      });
      expect(first).toMatchObject({
        version_no: 1,
        status: 'published',
        replayed: false,
      });
      const replay = await service.publish(w.actor, {
        organization_id: SCHOOL,
        policy_kind: 'award',
        body: POLICY_BODIES.award,
        intent_id: intent(1),
      });
      expect(replay).toMatchObject({ id: first.id, replayed: true });
      await expect(
        service.publish(w.actor, {
          organization_id: SCHOOL,
          policy_kind: 'award',
          body: { ...POLICY_BODIES.award, decimals: 2 },
          intent_id: intent(1),
        }),
      ).rejects.toMatchObject(
        refusal(ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST),
      );

      const second = await service.publish(w.actor, {
        organization_id: SCHOOL,
        policy_kind: 'award',
        body: { ...POLICY_BODIES.award, decimals: 2 },
        intent_id: intent(2),
      });
      expect(second.version_no).toBe(2);
      const statuses = w.db
        .rows('tertiary_policy_versions')
        .map((r) => [r.version_no, r.status]);
      expect(statuses).toEqual([
        [1, 'superseded'],
        [2, 'published'],
      ]);
      // Every publish wrote its audit fact inside the same transaction.
      expect(
        w.db.auditCalls.filter((c) => c.opts?.tx !== undefined),
      ).toHaveLength(2);
    });

    it('FR-001: a school outside the caller scope, a sibling school or a foreign-tenant school answers the same not-found', async () => {
      const w = makeWorld();
      const service = new TertiaryPolicyService(w.prisma, w.audit as never);
      const dto = (organization_id: string) => ({
        organization_id,
        policy_kind: 'fee' as const,
        body: POLICY_BODIES.fee,
        intent_id: `intent-scope-${organization_id}`,
      });
      for (const [actor, school] of [
        [actorFor([SCHOOL]), SIBLING_SCHOOL],
        [actorFor([], true), FOREIGN_SCHOOL],
        [actorFor([FOREIGN_SCHOOL]), FOREIGN_SCHOOL],
      ] as const) {
        await expect(service.publish(actor, dto(school))).rejects.toMatchObject(
          refusal(ErrorCode.TERTIARY_NOT_FOUND),
        );
      }
      expect(w.db.rows('tertiary_policy_versions')).toHaveLength(0);
    });

    it('FR-001: listing is bounded and keyset-paged', async () => {
      const w = makeWorld();
      const service = new TertiaryPolicyService(w.prisma, w.audit as never);
      w.seedPolicies(['fee', 'grading', 'award']);
      const first = await service.list(w.actor, {
        organization_id: SCHOOL,
        limit: 2,
      });
      expect(first.data).toHaveLength(2);
      expect(first.next_cursor).not.toBeNull();
      const rest = await service.list(w.actor, {
        organization_id: SCHOOL,
        limit: 2,
        after: first.next_cursor as string,
      });
      expect(rest.data).toHaveLength(1);
      expect(rest.next_cursor).toBeNull();
    });
  });
});
