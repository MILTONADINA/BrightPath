import { REQUEST } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { UniversityPolicyLifecycleService } from './policy-lifecycle.service';
import { currentPublishedPolicy } from './policy-read.helper';
import {
  policyValues,
  POLICY_FAMILIES,
  type PolicyFamily,
  type PolicyDraftInput,
} from './policy-contract';
import type { PolicyActor } from './policy-authority.helper';
import {
  projectPublishedPolicy,
  projectionVersion,
} from './policy-projection.helper';
import { storedValues } from './policy-columns.helper';
import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';

type Row = Record<string, unknown>;
function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([k, v]) => {
    if (k === 'AND') return (v as Row[]).every((w) => matches(row, w));
    if (k === 'OR') return (v as Row[]).some((w) => matches(row, w));
    const value = row[k];
    if (
      v !== null &&
      typeof v === 'object' &&
      !(v instanceof Date) &&
      !Array.isArray(v)
    ) {
      const op = v as Row;
      if ('not' in op) return value !== op.not;
      if ('in' in op) return (op.in as unknown[]).includes(value);
      if ('has' in op) return Array.isArray(value) && value.includes(op.has);
      if ('equals' in op)
        return JSON.stringify(value) === JSON.stringify(op.equals);
      if ('lte' in op) return Number(value) <= Number(op.lte);
      if ('gt' in op) return Number(value) > Number(op.gt);
    }
    return value === v;
  });
}
const values: Record<PolicyFamily, Prisma.InputJsonObject> = {
  workload: { max_courses: 3, max_credit_hundredths: 900 },
  section: { mode: 'learner_choice' },
  browse: { categories: ['chosen-category'] },
  waitlist: { offer_expiry_hours: 7 },
  registration: { load_limits: { credit: 700 }, accommodation_authority: null },
  late_transition: {
    transition_kinds: ['drop', 'swap'],
    academic_notation: null,
    notice_decision_required: true,
    refund_decision_required: false,
  },
};
/** The database defaults of the ledger's value columns. */
const LEDGER_DEFAULTS = {
  categories: [],
  load_kinds: [],
  load_maximums: [],
  transition_kinds: [],
};
const TENANT = '00000000-0000-4000-8000-00000000000a';
const SCHOOL = '00000000-0000-4000-8000-0000000000a1';
const actor: PolicyActor = {
  tenantId: TENANT,
  organizationId: SCHOOL,
  userId: '00000000-0000-4000-8000-0000000000e1',
  secondFactorVerified: true,
  impersonated: false,
};
const publisher = { ...actor, userId: '00000000-0000-4000-8000-0000000000e2' };
const reviewer = { ...actor, userId: '00000000-0000-4000-8000-0000000000e3' };
const tomorrow = new Date('2099-01-01T00:00:00Z');
const later = new Date('2099-02-01T00:00:00Z');
function input(family: PolicyFamily): PolicyDraftInput {
  return {
    organization_id: SCHOOL,
    family,
    programme_key: ['section', 'browse', 'waitlist'].includes(family)
      ? 'programme-a'
      : '',
    base_id: null,
    intent_id: `draft-${family}`,
    reason: 'Institution review',
    evidence: ['minutes-1'],
    effective_from: tomorrow,
    effective_to: later,
    values: values[family],
  };
}
async function harness() {
  const rows: Record<string, Row[]> = {};
  const tables: Record<
    string,
    { findFirst: jest.Mock; findMany: jest.Mock; create: jest.Mock }
  > = {};
  for (const name of [
    'tertiary_policy_facts',
    'tertiary_workload_rule_versions',
    'tertiary_section_policies',
    'tertiary_browse_policies',
    'tertiary_waitlist_policies',
    'tertiary_registration_policies',
    'tertiary_late_transition_policies',
    'access_grants',
    'access_grant_revocations',
    'organizations',
    'profiles',
    'tertiary_programme_versions',
    'audit_logs',
    'user_roles',
    'access_duty_conflicts',
  ]) {
    rows[name] = [];
    tables[name] = {
      findMany: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(rows[name].filter((r) => matches(r, where))),
      ),
      findFirst: jest.fn(
        ({ where, orderBy }: { where: Row; orderBy?: Row }) => {
          const found = rows[name].filter((r) => matches(r, where));
          if (orderBy) {
            const column = Object.keys(orderBy)[0];
            found.sort((a, b) => Number(b[column]) - Number(a[column]));
          }
          return Promise.resolve(found[0] ?? null);
        },
      ),
      create: jest.fn(({ data }: { data: Row }) => {
        const row = {
          id: `row-${name}-${rows[name].length}`,
          created_at: new Date(),
          ...(name === 'tertiary_policy_facts' ? LEDGER_DEFAULTS : {}),
          ...data,
        };
        rows[name].push(row);
        return Promise.resolve(row);
      }),
    };
  }
  rows.organizations.push({
    id: SCHOOL,
    tenant_id: TENANT,
    type: 'school',
    is_active: true,
    archived_at: null,
  });
  rows.tertiary_programme_versions.push({
    id: 'programme-version',
    tenant_id: TENANT,
    organization_id: SCHOOL,
    programme_key: 'programme-a',
    academic_program_id: 'academic-programme',
  });
  for (const who of [actor, publisher, reviewer]) {
    rows.profiles.push({
      id: who.userId,
      tenant_id: actor.tenantId,
      archived_at: null,
      status: 'active',
    });
    rows.user_roles.push({
      id: `role-${who.userId}`,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      user_id: who.userId,
    });
    for (const family of POLICY_FAMILIES) {
      rows.access_grants.push({
        id: `${who.userId}-${family}`,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        principal_id: who.userId,
        scope_kind: 'SCHOOL',
        status: 'ACTIVE',
        granted_by: 'issuer',
        mfa_condition: 'NONE',
        role: null,
        delegable: false,
        operations: [`school.named_approver.tertiary.policy.${family}`],
        effective_from: new Date('2000-01-01Z'),
        effective_to: null,
      });
    }
  }
  const tx = {
    ...tables,
    ...auditFactsFake(),
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: jest
      .fn()
      .mockImplementation(() =>
        Promise.resolve([
          { epoch_ms: Date.now(), isolation: 'read committed' },
        ]),
      ),
  };
  const prisma = {
    $transaction: jest.fn(async (fn: (db: typeof tx) => Promise<unknown>) => {
      const snapshot = structuredClone(rows);
      try {
        return await fn(tx);
      } catch (e) {
        for (const n of Object.keys(rows)) rows[n] = snapshot[n];
        throw e;
      }
    }),
  };
  const module = await Test.createTestingModule({
    providers: [
      UniversityPolicyLifecycleService,
      { provide: PrismaService, useValue: prisma },
      // The real shared approver check over the same stored rows.
      NamedApproverService,
      { provide: REQUEST, useValue: { user: { tenant_id: TENANT } } },
    ],
  }).compile();
  return {
    service: await module.resolve(UniversityPolicyLifecycleService),
    rows,
    tables,
    tx,
    prisma,
  };
}

describe('institution policy lifecycle J152 J153 J154 J157 J158 J159', () => {
  it.each(POLICY_FAMILIES)(
    '%s drafts, independently publishes, replays, supersedes and withdraws without altering history',
    async (family) => {
      const h = await harness();
      const i = input(family);
      const draft = await h.service.draft(actor, i);
      expect(draft.fact.kind).toBe('draft');
      expect((await h.service.draft(actor, i)).fact.id).toBe(draft.fact.id);
      const decision = {
        ...i,
        draft_id: draft.fact.id,
        intent_id: `publish-${family}`,
      };
      await expect(h.service.publish(actor, decision)).rejects.toMatchObject({
        response: { code: 'TERTIARY_POLICY_AUTHORITY_REFUSED' },
      });
      const published = await h.service.publish(publisher, decision);
      expect(published.fact.kind).toBe('published');
      expect((await h.service.publish(publisher, decision)).replayed).toBe(
        true,
      );
      const scope = {
        tenant_id: actor.tenantId,
        organization_id: i.organization_id,
        family,
        programme_key: i.programme_key,
      };
      const db = h.tx as Prisma.TransactionClient;
      expect((await currentPublishedPolicy(db, scope, tomorrow)).id).toBe(
        published.fact.id,
      );
      await expect(
        currentPublishedPolicy(db, scope, new Date('2098-12-31Z')),
      ).rejects.toMatchObject({
        response: { code: 'TERTIARY_POLICY_NOT_AVAILABLE' },
      });
      await expect(
        currentPublishedPolicy(db, scope, later),
      ).rejects.toMatchObject({
        response: { code: 'TERTIARY_POLICY_NOT_AVAILABLE' },
      });
      await expect(
        currentPublishedPolicy(
          db,
          { ...scope, tenant_id: 'tenant-b' },
          tomorrow,
        ),
      ).rejects.toThrow();
      const nextInput = {
        ...i,
        base_id: published.fact.id,
        intent_id: `next-${family}`,
        effective_from: later,
        effective_to: new Date('2099-03-01Z'),
      };
      const next = await h.service.draft(actor, nextInput);
      const replacement = await h.service.publish(publisher, {
        ...nextInput,
        draft_id: next.fact.id,
        intent_id: `replace-${family}`,
      });
      expect(replacement.fact.base_id).toBe(published.fact.id);
      expect((await currentPublishedPolicy(db, scope, tomorrow)).id).toBe(
        published.fact.id,
      );
      expect((await currentPublishedPolicy(db, scope, later)).id).toBe(
        replacement.fact.id,
      );
      const withdraw = {
        ...i,
        base_id: replacement.fact.id,
        draft_id: replacement.fact.id,
        intent_id: `withdraw-${family}`,
      };
      const withdrawn = await h.service.withdraw(reviewer, withdraw);
      expect(withdrawn.fact.kind).toBe('withdrawn');
      expect((await h.service.withdraw(reviewer, withdraw)).replayed).toBe(
        true,
      );
      await expect(currentPublishedPolicy(db, scope, later)).rejects.toThrow();
      expect(h.rows.tertiary_policy_facts).toHaveLength(5);
      expect(h.rows.audit_logs).toHaveLength(5);
      expect(storedValues(family, published.fact)).toEqual(values[family]);
      expect(h.prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
        isolationLevel: 'ReadCommitted',
      });
    },
  );
  it.each([
    'absent',
    'revoked',
    'future',
    'expired',
    'wrong-school',
    'wrong-tenant',
    'impersonated',
    'scope',
    'root',
    'archived',
  ])('refuses %s authority before writes', async (state) => {
    const h = await harness();
    let who = actor;
    const grant = h.rows.access_grants[0];
    // 'absent' keeps the role-label row: a label alone publishes nothing.
    if (state === 'absent') h.rows.access_grants = [];
    if (state === 'revoked')
      h.rows.access_grant_revocations.push({
        tenant_id: actor.tenantId,
        organization_id: SCHOOL,
        grant_id: grant.id,
        revoked_at: new Date('2000-01-01Z'),
      });
    if (state === 'future') grant.effective_from = tomorrow;
    if (state === 'expired') grant.effective_to = new Date('2000-01-01Z');
    if (state === 'wrong-school') grant.organization_id = 'school-b';
    if (state === 'wrong-tenant') grant.tenant_id = 'tenant-b';
    if (state === 'impersonated') who = { ...actor, impersonated: true };
    if (state === 'scope') who = { ...actor, organizationId: reviewer.userId };
    if (state === 'root') h.rows.organizations[0].type = 'group';
    if (state === 'archived') h.rows.organizations[0].archived_at = new Date();
    await expect(
      h.service.publish(who, { ...input('workload'), draft_id: 'draft-1' }),
    ).rejects.toThrow();
    expect(h.rows.tertiary_policy_facts).toHaveLength(0);
    expect(h.rows.audit_logs).toHaveLength(0);
  });
  it.each(POLICY_FAMILIES)(
    '%s: a repeated draft intent is compared on the typed columns, with no JSON stored',
    async (family) => {
      const h = await harness();
      const first = await h.service.draft(actor, input(family));
      const again = await h.service.draft(actor, input(family));
      expect(again).toMatchObject({
        replayed: true,
        fact: { id: first.fact.id },
      });
      expect(h.rows.tertiary_policy_facts[0]).not.toHaveProperty('values');
      expect(h.rows.tertiary_policy_facts[0]).not.toHaveProperty('request');
    },
  );
  it('separates drafter and publisher, checks stale bases, exact replay and atomic failure', async () => {
    const h = await harness();
    const i = input('workload');
    const d = await h.service.draft(actor, i);
    const decision = { ...i, draft_id: d.fact.id, intent_id: 'decision-1' };
    await expect(h.service.publish(actor, decision)).rejects.toThrow();
    await expect(
      h.service.draft(actor, {
        ...i,
        values: { max_courses: 5, max_credit_hundredths: 800 },
      }),
    ).rejects.toMatchObject({
      response: { code: 'TERTIARY_POLICY_INTENT_REUSED' },
    });
    await expect(
      h.service.publish(publisher, { ...decision, base_id: 'stale' }),
    ).rejects.toThrow();
    h.tables.audit_logs.create.mockRejectedValueOnce(
      new Error('audit unavailable'),
    );
    await expect(h.service.publish(publisher, decision)).rejects.toThrow(
      'audit unavailable',
    );
    expect(h.rows.tertiary_workload_rule_versions).toHaveLength(0);
    expect(h.rows.tertiary_policy_facts).toHaveLength(1);
    const p = await h.service.publish(publisher, decision);
    await expect(
      h.service.withdraw(publisher, {
        ...decision,
        intent_id: 'withdraw-self',
        base_id: p.fact.id,
        draft_id: p.fact.id,
      }),
    ).rejects.toThrow();
    await expect(
      h.service.publish(publisher, {
        ...decision,
        intent_id: 'stale-decision',
      }),
    ).rejects.toThrow();
    for (const code of ['P2002', 'P2034']) {
      h.prisma.$transaction.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('race', {
          code,
          clientVersion: 'test',
        }),
      );
      await expect(
        h.service.draft(actor, { ...i, intent_id: `race-${code}` }),
      ).rejects.toMatchObject({
        response: { code: 'TERTIARY_POLICY_CHANGED' },
      });
    }
  });
  it('refuses malformed values, evidence, windows, programme identity and unsupported cohort mode', async () => {
    const h = await harness();
    const i = input('workload');
    for (const change of [
      { reason: '' },
      { evidence: [] },
      { programme_key: 'wrong' },
      { values: {} },
      { effective_to: tomorrow },
      { effective_from: new Date('2000-01-01Z') },
      { effective_from: new Date('invalid') },
      { family: 'unknown' as PolicyFamily },
      { effective_from: new Date('2099-01-01T01:00:00Z') },
    ]) {
      await expect(
        h.service.draft(actor, { ...i, ...change }),
      ).rejects.toThrow();
    }
    h.rows.tertiary_programme_versions = [];
    await expect(h.service.draft(actor, input('section'))).rejects.toThrow();
    for (const family of POLICY_FAMILIES) {
      expect(() => policyValues(family, null)).toThrow();
      expect(() => policyValues(family, { extra: 1 })).toThrow();
    }
    for (const [family, value] of [
      ['workload', { max_courses: -1, max_credit_hundredths: 1 }],
      ['section', { mode: 'cohort_assignment' }],
      ['browse', { categories: ['x', 'x'] }],
      ['waitlist', { offer_expiry_hours: 0 }],
      ['registration', { load_limits: {}, accommodation_authority: null }],
      [
        'registration',
        { load_limits: { credit: 1 }, accommodation_authority: '' },
      ],
      [
        'late_transition',
        { ...values.late_transition, transition_kinds: ['add'] },
      ],
      [
        'late_transition',
        { ...values.late_transition, notice_decision_required: 'yes' },
      ],
    ] as [PolicyFamily, Prisma.InputJsonObject][])
      expect(() => policyValues(family, value)).toThrow();
    await expect(
      projectionVersion(h.tx as Prisma.TransactionClient, {
        tenant_id: 't',
        organization_id: 'o',
        family: 'invalid',
        programme_key: '',
      }),
    ).rejects.toThrow();
    await expect(
      projectPublishedPolicy(
        h.tx as Prisma.TransactionClient,
        { family: 'invalid' } as Prisma.tertiary_policy_factsGetPayload<object>,
      ),
    ).rejects.toThrow();
    expect(h.rows.tertiary_policy_facts).toHaveLength(0);
  });
  it('refuses unknown, expired and mismatched draft references, non-forward replacement and invalid withdrawal', async () => {
    const h = await harness();
    const i = input('workload');
    const missing = { ...i, draft_id: 'missing', intent_id: 'missing-draft' };
    await expect(h.service.publish(publisher, missing)).rejects.toMatchObject({
      response: { code: 'TERTIARY_POLICY_CHANGED' },
    });
    await expect(h.service.withdraw(publisher, missing)).rejects.toMatchObject({
      response: { code: 'TERTIARY_POLICY_INVALID' },
    });
    const d = await h.service.draft(actor, i);
    h.rows.tertiary_policy_facts[0].effective_from = new Date('2000-01-01Z');
    await expect(
      h.service.publish(publisher, { ...missing, draft_id: d.fact.id }),
    ).rejects.toMatchObject({ response: { code: 'TERTIARY_POLICY_CHANGED' } });
    h.rows.tertiary_policy_facts[0].effective_from = tomorrow;
    const p = await h.service.publish(publisher, {
      ...missing,
      draft_id: d.fact.id,
      intent_id: 'published-1',
    });
    const next = await h.service.draft(actor, {
      ...i,
      base_id: p.fact.id,
      intent_id: 'non-forward',
    });
    await expect(
      h.service.publish(publisher, {
        ...missing,
        draft_id: next.fact.id,
        base_id: p.fact.id,
        intent_id: 'non-forward-publish',
      }),
    ).rejects.toMatchObject({ response: { code: 'TERTIARY_POLICY_CHANGED' } });
    h.rows.tertiary_policy_facts.find((r) => r.id === next.fact.id)!.base_id =
      null;
    await expect(
      h.service.publish(publisher, {
        ...missing,
        draft_id: next.fact.id,
        base_id: p.fact.id,
        intent_id: 'base-mismatch',
      }),
    ).rejects.toMatchObject({ response: { code: 'TERTIARY_POLICY_CHANGED' } });
  });
});
