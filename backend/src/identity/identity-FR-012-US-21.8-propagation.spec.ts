import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { ParentsChildrenService } from '../parents/parents-children.service';
import { narrowGuardianDerivedPaymentStudentIds } from '../parents/parents-live-learners.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  IDENTITY_RELATIONSHIPS_FLAG_ENV,
  identityRelationshipsEnabled,
  resolveLiveLearnerSet,
} from './learner-relationship-live-set.helper';
import {
  compareLearnerSets,
  dualReadGuardianLearnerSets,
} from './learner-relationship-dual-read.helper';

/**
 * FR-012 / FR-018 / FR-011 / US-21.8 propagation (rollout steps 3-5).
 *
 * Flag identity.relationships ON: revoking, expiring or disputing one purpose
 * for one learner denies that learner on every path wired to that purpose at
 * the next request, and leaves the sibling learner and the other purposes
 * intact. Flag OFF: the legacy student_guardians behaviour is unchanged and
 * learner_relationships is never read. The step 3 backfill creates guardian
 * rows only: no pickup, emergency-contact or primary-contact row.
 */

const T = '00000000-0000-4000-8000-0000000000a1';
const ORG = '11111111-1111-4111-8111-111111111111';
const OTHER_ORG = '11111111-1111-4111-8111-222222222222';
const PARENT_USER = '33333333-3333-4333-8333-333333333333';
const GUARDIAN = '44444444-4444-4444-8444-444444444444';
const LEARNER_A = '55555555-5555-4555-8555-55555555555a';
const LEARNER_B = '55555555-5555-4555-8555-55555555555b';
const NOW = new Date();
const PAST = new Date(NOW.getTime() - 86_400_000);
const FUTURE = new Date(NOW.getTime() + 86_400_000);

interface Rel {
  id: string;
  tenant_id: string;
  organization_id: string;
  learner_id: string;
  party_type: string;
  party_id: string;
  purpose: string;
  state: string;
  effective_from: Date;
  effective_to: Date | null;
}

function rel(
  learner: string,
  purpose: string,
  over: Partial<Rel> = {},
): Rel {
  return {
    id: `${learner}:${purpose}`,
    tenant_id: T,
    organization_id: ORG,
    learner_id: learner,
    party_type: 'guardian',
    party_id: GUARDIAN,
    purpose,
    state: 'active',
    effective_from: PAST,
    effective_to: null,
    ...over,
  };
}

function link(learner: string) {
  return {
    id: `sg-${learner}`,
    student_id: learner,
    students: {
      first_name: 'F',
      last_name: 'L',
      admission_number: `ADM-${learner.slice(-1)}`,
      profiles: { full_name: 'Learner' },
      student_enrollments: [],
    },
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Args = { where?: any };

function harness(relationships: Rel[]) {
  const legacy = [link(LEARNER_A), link(LEARNER_B)];
  const prisma = {
    student_guardians: {
      findMany: jest.fn(async ({ where }: Args = {}) => {
        if (where?.tenant_id !== T) return [];
        const allowed: string[] | undefined = where?.student_id?.in;
        return legacy.filter((l) => !allowed || allowed.includes(l.student_id));
      }),
    },
    guardians: {
      findMany: jest.fn(async ({ where }: Args = {}) =>
        where?.tenant_id === T && where?.user_id === PARENT_USER
          ? [{ id: GUARDIAN }]
          : [],
      ),
    },
    organizations: {
      findMany: jest.fn(async ({ where }: Args = {}) =>
        where?.tenant_id === T ? [{ id: ORG }] : [],
      ),
    },
    // Deliberately returns every row regardless of `where`: the helper must
    // re-check tenant, school, party, purpose and liveness itself.
    learner_relationships: {
      findMany: jest.fn(async () => relationships),
    },
  };
  const service = new ParentsChildrenService(
    prisma as unknown as PrismaService,
  );
  const children = async () => {
    const [list, linked, active] = await Promise.all([
      service.getParentChildren(T, PARENT_USER),
      service.getParentLinkedStudents(T, PARENT_USER),
      service.getParentChildrenActive(T, PARENT_USER),
    ]);
    return {
      children: list.map((c) => c.student_id).sort(),
      linked: linked.map((c) => c.id).sort(),
      active: active.map((c) => c.id).sort(),
    };
  };
  const payments = () =>
    narrowGuardianDerivedPaymentStudentIds(
      prisma as unknown as PrismaService,
      T,
      PARENT_USER,
      [LEARNER_A, LEARNER_B],
    );
  return { prisma, children, payments };
}

const BOTH_PURPOSES = [
  rel(LEARNER_A, 'guardian'),
  rel(LEARNER_A, 'payer'),
  rel(LEARNER_B, 'guardian'),
  rel(LEARNER_B, 'payer'),
];

describe('FR-012 / US-21.8 relationship propagation', () => {
  const saved = process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV];
  afterEach(() => {
    if (saved === undefined) delete process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV];
    else process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV] = saved;
  });

  describe('flag identity.relationships ON', () => {
    beforeEach(() => {
      process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV] = 'on';
    });

    it('all live: every path keeps both learners', async () => {
      const h = harness(BOTH_PURPOSES);
      expect(await h.children()).toEqual({
        children: [LEARNER_A, LEARNER_B],
        linked: [LEARNER_A, LEARNER_B],
        active: [LEARNER_A, LEARNER_B],
      });
      expect(await h.payments()).toEqual([LEARNER_A, LEARNER_B]);
    });

    it('revoking the guardian purpose for A denies A on every guardian path, keeps sibling B and the payer purpose', async () => {
      const h = harness([
        rel(LEARNER_A, 'guardian', { state: 'revoked' }),
        rel(LEARNER_A, 'payer'),
        rel(LEARNER_B, 'guardian'),
        rel(LEARNER_B, 'payer'),
      ]);
      expect(await h.children()).toEqual({
        children: [LEARNER_B],
        linked: [LEARNER_B],
        active: [LEARNER_B],
      });
      expect(await h.payments()).toEqual([LEARNER_A, LEARNER_B]);
    });

    it('revoking the payer purpose for A denies A on the payment path only', async () => {
      const h = harness([
        rel(LEARNER_A, 'guardian'),
        rel(LEARNER_A, 'payer', { state: 'revoked' }),
        rel(LEARNER_B, 'guardian'),
        rel(LEARNER_B, 'payer'),
      ]);
      expect(await h.payments()).toEqual([LEARNER_B]);
      expect((await h.children()).children).toEqual([LEARNER_A, LEARNER_B]);
    });

    it.each([
      ['expired', { effective_to: NOW }],
      ['disputed', { state: 'disputed' }],
      ['superseded', { state: 'superseded' }],
      ['not yet effective', { effective_from: FUTURE }],
      ['other school', { organization_id: OTHER_ORG }],
      ['other tenant', { tenant_id: '00000000-0000-4000-8000-0000000000b2' }],
      ['other party', { party_id: '99999999-9999-4999-8999-999999999999' }],
    ])('a %s guardian relationship for A is denied at the next request', async (_label, over) => {
      const h = harness([
        rel(LEARNER_A, 'guardian', over as Partial<Rel>),
        rel(LEARNER_B, 'guardian'),
      ]);
      const out = await h.children();
      expect(out.children).toEqual([LEARNER_B]);
      expect(out.linked).toEqual([LEARNER_B]);
      expect(out.active).toEqual([LEARNER_B]);
    });

    it('a narrowed relationship inside its interval stays live', async () => {
      const h = harness([
        rel(LEARNER_A, 'guardian', { state: 'narrowed', effective_to: FUTURE }),
      ]);
      expect((await h.children()).children).toEqual([LEARNER_A]);
    });

    it('revocation propagates between two requests with no cache', async () => {
      const rows = [rel(LEARNER_A, 'guardian'), rel(LEARNER_B, 'guardian')];
      const h = harness(rows);
      expect((await h.children()).linked).toEqual([LEARNER_A, LEARNER_B]);
      rows[0].state = 'revoked';
      expect((await h.children()).linked).toEqual([LEARNER_B]);
    });

    it('no relationship rows at all: every path is empty (deny by default)', async () => {
      const h = harness([]);
      expect(await h.children()).toEqual({ children: [], linked: [], active: [] });
      expect(await h.payments()).toEqual([]);
    });

    it('queries carry tenant AND school predicates', async () => {
      const h = harness(BOTH_PURPOSES);
      await h.children();
      const where = h.prisma.learner_relationships.findMany.mock.calls[0][0].where;
      expect(where.tenant_id).toBe(T);
      expect(where.organization_id).toEqual({ in: [ORG] });
      expect(where.purpose).toBe('guardian');
    });
  });

  describe('flag identity.relationships OFF (default)', () => {
    it.each([undefined, '', 'true', '1', 'ON', 'yes'])(
      'value %p leaves the legacy path unchanged and never reads learner_relationships',
      async (value) => {
        if (value === undefined) delete process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV];
        else process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV] = value;
        expect(identityRelationshipsEnabled()).toBe(false);
        const h = harness([rel(LEARNER_A, 'guardian', { state: 'revoked' })]);
        expect(await h.children()).toEqual({
          children: [LEARNER_A, LEARNER_B],
          linked: [LEARNER_A, LEARNER_B],
          active: [LEARNER_A, LEARNER_B],
        });
        expect(await h.payments()).toEqual([LEARNER_A, LEARNER_B]);
        expect(h.prisma.learner_relationships.findMany).not.toHaveBeenCalled();
        for (const call of h.prisma.student_guardians.findMany.mock.calls) {
          expect(call[0].where.student_id).toBeUndefined();
        }
      },
    );

    it('only the server environment is an input to the flag', () => {
      expect(identityRelationshipsEnabled({ [IDENTITY_RELATIONSHIPS_FLAG_ENV]: 'on' })).toBe(true);
      expect(identityRelationshipsEnabled({ 'x-identity-relationships': 'on' })).toBe(false);
      expect(identityRelationshipsEnabled({})).toBe(false);
    });
  });

  describe('live-set helper', () => {
    it('an unanswerable query is the empty set without a read', async () => {
      const reader = { learner_relationships: { findMany: jest.fn() } };
      const base = {
        tenantId: T,
        organizationIds: [ORG],
        parties: [{ party_type: 'guardian' as const, party_id: GUARDIAN }],
        purpose: 'guardian' as const,
        at: NOW,
      };
      for (const q of [
        { ...base, organizationIds: [] },
        { ...base, parties: [] },
        { ...base, tenantId: '' },
        { ...base, learnerIds: [] },
      ]) {
        expect(await resolveLiveLearnerSet(reader as never, q)).toEqual([]);
      }
      expect(reader.learner_relationships.findMany).not.toHaveBeenCalled();
    });

    it('a forged candidate list can only narrow', async () => {
      const reader = {
        learner_relationships: { findMany: jest.fn(async () => BOTH_PURPOSES) },
      };
      const out = await resolveLiveLearnerSet(reader as never, {
        tenantId: T,
        organizationIds: [ORG],
        parties: [{ party_type: 'guardian', party_id: GUARDIAN }],
        purpose: 'guardian',
        at: NOW,
        learnerIds: [LEARNER_A, '77777777-7777-4777-8777-777777777777'],
      });
      expect(out).toEqual([LEARNER_A]);
    });
  });

  describe('step 4 dual-read comparison', () => {
    it('reports opaque-id differences and is never a grant', () => {
      const cmp = compareLearnerSets([LEARNER_A, LEARNER_B], [LEARNER_B]);
      expect(cmp).toEqual({
        kind: 'diagnostic_not_a_grant',
        legacy_count: 2,
        live_count: 1,
        matched_count: 1,
        legacy_only: [LEARNER_A],
        live_only: [],
        equal: false,
      });
      expect(Object.isFrozen(cmp)).toBe(true);
    });

    it('compares the legacy and live sets for one guardian principal', async () => {
      const h = harness([
        rel(LEARNER_A, 'guardian', { state: 'revoked' }),
        rel(LEARNER_B, 'guardian'),
      ]);
      const cmp = await dualReadGuardianLearnerSets(h.prisma as never, {
        tenantId: T,
        organizationIds: [ORG],
        principalUserId: PARENT_USER,
        at: NOW,
      });
      expect(cmp.legacy_only).toEqual([LEARNER_A]);
      expect(cmp.live_only).toEqual([]);
      const legacyWhere = h.prisma.student_guardians.findMany.mock.calls[0][0].where;
      expect(legacyWhere.tenant_id).toBe(T);
      expect(legacyWhere.students.organization_id).toEqual({ in: [ORG] });
    });
  });

  describe('step 3 backfill SQL', () => {
    const dir = join(__dirname, '../../../supabase/migrations');
    const file = readdirSync(dir).find((f) =>
      /^\d{14}_21_identity_round2_backfill_contact_changes\.sql$/.test(f),
    );
    // The round migration holds the backfill (Part A) and the contact change
    // tables (Part B); only Part A is the step 3 backfill.
    const sql = (file ? readFileSync(join(dir, file), 'utf8') : '').split(
      '-- ===== Part B',
    )[0];
    const code = sql
      .split('\n')
      .filter((line) => !line.trim().startsWith('--'))
      .join('\n');

    it('exists', () => {
      expect(file).toBeDefined();
    });

    it('creates no pickup, emergency-contact or primary-contact rows', () => {
      expect(code).not.toMatch(/'pickup'/);
      expect(code).not.toMatch(/'emergency_contact'/);
      expect(code).not.toMatch(/primary/i);
      expect(code).not.toMatch(/can_pickup|is_emergency_contact|is_primary_contact/);
      const purposes = [...code.matchAll(/'(guardian|payer|sponsor|communication)'/g)].map(
        (m) => m[1],
      );
      expect(new Set(purposes)).toEqual(new Set(['guardian']));
    });

    it('is idempotent, legacy-marked, scoped and static', () => {
      const inserts = code.match(/INSERT INTO/g) ?? [];
      const conflicts = code.match(/ON CONFLICT DO NOTHING/g) ?? [];
      expect(inserts.length).toBe(3);
      expect(conflicts.length).toBe(inserts.length);
      expect(code).toMatch(/s\.organization_id/);
      expect(code).toMatch(/s\.tenant_id = sg\.tenant_id/);
      expect(code).toMatch(/o\.tenant_id = sg\.tenant_id/);
      expect(code).toMatch(/learner_relationship_versions/);
      expect(code).toMatch(/learner_relationship_outbox/);
      expect(code).not.toMatch(/\bDO\s+\$\$|\bEXECUTE\b/);
      expect(code).not.toMatch(/\bUPDATE\s+public\.student_guardians|\bDELETE\b/);
    });
  });
});
