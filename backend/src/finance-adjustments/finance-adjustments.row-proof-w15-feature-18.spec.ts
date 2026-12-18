import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
  FINANCE_ACCEPTANCE_MATRIX,
  matrixComplete,
  type AcceptanceBoundary,
} from './finance-acceptance-matrix';
import { FinancePlanAgreementsService } from './finance-plan-agreements.service';
import {
  derivePlanState,
  transition,
  type PlanEvent,
  type PlanState,
} from './finance-plan-state.helper';
import {
  FINANCE_DEFAULT_DISABLED_ACTIONS,
  collectionActionPermitted,
  educationAccessAffectedByPaymentState,
} from './finance-controls.contract';
import { ErrorCode } from '../common/errors/error-codes';
import {
  OTHER_SCHOOL,
  SCHOOL,
  STUDENT,
  TENANT,
  principal,
} from './rows/row-fixtures';

/**
 * Feature 18 row proofs (w15). The real acceptance matrix, the real plan
 * agreement service and the real control contract run; only the database is a
 * minimal in-memory double and the clock is not consulted at all.
 *
 * FR-027 and US-18.8 stay NOT_PROVEN: the matrix names every boundary but
 * carries no RED/GREEN mutation receipt, and BLUEPRINT 9.9 says a mock, a
 * sandbox or a green unit test is not settlement evidence. What IS true today
 * is that no boundary can be reported complete, and that a single missing
 * receipt blocks completion.
 */

type Row = Record<string, unknown>;

const PAYER_USER = '0f9b1c44-1111-4444-8444-000000000001';
const PAYER_REF = '0f9b1c44-2222-4444-8444-000000000002';
const INTENT_1 = '0f9b1c44-3333-4444-8444-000000000003';
const INTENT_2 = '0f9b1c44-4444-4444-8444-000000000004';
const INTENT_3 = '0f9b1c44-5555-4444-8444-000000000005';
const INTENT_4 = '0f9b1c44-6666-4444-8444-000000000006';
const INTENT_5 = '0f9b1c44-7777-4444-8444-000000000007';

const INSTALLMENTS = [
  { due_on: '2026-12-01', amount: '60.00' },
  { due_on: '2027-01-01', amount: '40.00' },
];

interface Query {
  model: string;
  operation: string;
  where: Row;
}

function matches(row: Row, where: Row | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, value]) =>
    value === undefined ? true : row[key] === value,
  );
}

/**
 * In-memory Prisma double for the plan tables. Every `where` is recorded so a
 * test can assert that each query carries the explicit tenant (and, on plan
 * tables, the leaf-school) predicate that Prisma's service role needs.
 */
function planWorld() {
  const queries: Query[] = [];
  const agreements: Row[] = [];
  const events: Row[] = [];
  const audits: Row[] = [];
  let sequence = 0;

  const record = (model: string, operation: string, where?: Row) => {
    queries.push({ model, operation, where: where ?? {} });
  };

  const api = () => ({
    students: {
      findFirst: async ({ where }: { where?: Row }) => {
        record('students', 'findFirst', where);
        const row = { id: STUDENT, tenant_id: TENANT, organization_id: SCHOOL };
        return matches(row, where) ? { id: STUDENT } : null;
      },
    },
    student_guardians: {
      findFirst: async ({ where }: { where?: Row }) => {
        record('student_guardians', 'findFirst', where);
        const row = {
          id: 'link-1',
          tenant_id: TENANT,
          student_id: STUDENT,
          guardian_id: PAYER_REF,
        };
        return matches(row, where) ? { id: 'link-1' } : null;
      },
    },
    guardians: {
      findFirst: async ({ where }: { where?: Row }) => {
        record('guardians', 'findFirst', where);
        const row = { id: PAYER_REF, tenant_id: TENANT, user_id: PAYER_USER };
        return matches(row, where) ? { user_id: PAYER_USER } : null;
      },
    },
    finance_plan_agreements: {
      findFirst: async ({ where }: { where?: Row }) => {
        record('finance_plan_agreements', 'findFirst', where);
        return agreements.find((r) => matches(r, where)) ?? null;
      },
      create: async ({ data }: { data: Row }) => {
        sequence += 1;
        const row: Row = {
          id: `plan-${sequence}`,
          created_at: new Date(Date.UTC(2026, 10, 1, 0, 0, sequence)),
          ...data,
        };
        agreements.push(row);
        return { ...row };
      },
    },
    finance_plan_events: {
      findFirst: async ({ where }: { where?: Row }) => {
        record('finance_plan_events', 'findFirst', where);
        return events.find((r) => matches(r, where)) ?? null;
      },
      findMany: async ({ where }: { where?: Row }) => {
        record('finance_plan_events', 'findMany', where);
        return events
          .filter((r) => matches(r, where))
          .sort(
            (a, b) =>
              (a.created_at as Date).getTime() -
              (b.created_at as Date).getTime(),
          )
          .map((r) => ({ event: r.event }));
      },
      create: async ({ data }: { data: Row }) => {
        sequence += 1;
        const row: Row = {
          id: `event-${sequence}`,
          created_at: new Date(Date.UTC(2026, 10, 2, 0, 0, sequence)),
          ...data,
        };
        events.push(row);
        return { ...row };
      },
    },
    audit_logs: {
      create: async ({ data }: { data: Row }) => {
        audits.push({ ...data });
        return data;
      },
    },
  });

  const prisma = {
    ...api(),
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(api()),
  };

  return {
    agreements,
    events,
    audits,
    queries,
    service: new FinancePlanAgreementsService(prisma as never),
  };
}

const planPrincipal = (overrides: Parameters<typeof principal>[0] = {}) =>
  principal({ operationId: 'finance.plan.propose', ...overrides });

describe('BP-FINANCE-VERIFICATION-001 FR-027 NOT_PROVEN (mutation receipts for every named finance boundary are unrecorded; see the inner title) the finance matrix cannot claim an unproven boundary', () => {
  it('BP-FINANCE-VERIFICATION-001 FR-027 NOT_PROVEN (mutation receipts for every named finance boundary are unrecorded, so no boundary completion can be claimed): the matrix names each required boundary, every in-feature boundary points at a real spec with real cases, and one missing receipt blocks completion', () => {
    const named = FINANCE_ACCEPTANCE_MATRIX.map((b) => b.boundary).join(' | ');
    // FR-027 sentence one: the six defects the matrix must detect.
    for (const required of [
      'duplicate cohort',
      'wrong scope',
      'callback forgery',
      'race',
      'paging',
      'revocation',
    ]) {
      expect(named).toContain(required);
    }
    // FR-027 sentence two: the BLUEPRINT 9.9 list it must also exercise.
    for (const required of [
      'rounding',
      'currencies',
      'stale',
      'reused',
      'unallocated',
      'timeout',
      'dispute',
      'document-version',
      'offline',
    ]) {
      expect(named).toContain(required);
    }
    // A boundary that points at an in-feature spec must point at a real file
    // that really contains cases; a dangling reference proves nothing.
    for (const boundary of FINANCE_ACCEPTANCE_MATRIX.filter(
      (b) => b.spec.endsWith('.spec.ts') && !b.spec.includes('/'),
    )) {
      const rowSpecPath = path.join(__dirname, 'rows', boundary.spec);
      expect(existsSync(rowSpecPath)).toBe(true);
      expect(readFileSync(rowSpecPath, 'utf8')).toMatch(/\bit\(/);
    }
    // Nothing may claim settlement evidence today: no receipt exists, and the
    // shipped matrix is therefore not complete (BLUEPRINT 9.9).
    expect(FINANCE_ACCEPTANCE_MATRIX.every((b) => b.receipt === null)).toBe(
      true,
    );
    expect(matrixComplete()).toBe(false);
    // One missing receipt for one named boundary blocks completion, whichever
    // boundary it is.
    const recorded = FINANCE_ACCEPTANCE_MATRIX.map((b): AcceptanceBoundary => ({
      ...b,
      mutation: 'RECORDED',
      receipt: 'r',
    }));
    expect(matrixComplete(recorded)).toBe(true);
    recorded.forEach((_, index) => {
      const withoutOne = recorded.map((b, i) =>
        i === index ? { ...b, receipt: null } : b,
      );
      expect(matrixComplete(withoutOne)).toBe(false);
    });
  });
});

describe('BP-FINANCE-DEBT-ACTION-001 / BP-FINANCE-PAYMENT-PLAN-001 US-18.6 NOT_PROVEN (debt-action half rests on compiled constants; see the inner title) governed debt actions and explicit plan agreement', () => {
  it('BP-FINANCE-DEBT-ACTION-001 BP-FINANCE-PAYMENT-PLAN-001 US-18.6 NOT_PROVEN (debt-action half rests on compiled constants; referral minimisation and revocation history unproven): no debt action can act, no payment state can deny access, silence never agrees, and a missed instalment opens review while renegotiation preserves the prior terms', async () => {
    // --- debt actions are separate governed operations (BLUEPRINT 9.8) ---
    expect([...FINANCE_DEFAULT_DISABLED_ACTIONS]).toEqual([
      'penalty',
      'restriction',
      'automatic_allocation',
      'collection',
      'write_off',
      'reminder',
      'payment_plan',
    ]);
    // Complete evidence on an APPROVED policy still authorises nothing: there is
    // no activation operation in this feature, so every action stays disabled.
    expect(
      collectionActionPermitted({
        approved: true,
        basis_ref: 'b',
        notice_ref: 'n',
        hardship_ref: 'h',
        dispute_ref: 'd',
        cost_ref: 'c',
      }),
    ).toBe(false);
    expect(collectionActionPermitted(null)).toBe(false);
    // Non-response or late payment never denies education or health access.
    for (const state of ['overdue', 'late', 'unpaid', 'defaulted', 'review']) {
      expect(educationAccessAffectedByPaymentState(state)).toBe(false);
    }

    // --- the plan state machine: silence never agrees, nothing terminates ---
    const vocabulary: PlanState[] = [
      'proposed',
      'agreed',
      'review',
      'superseded',
    ];
    const anyEvent: PlanEvent[] = [
      'proposed',
      'accepted',
      'missed_installment',
      'renegotiated',
    ];
    // No event other than the payer's own `accepted` ever produces agreement.
    for (const event of anyEvent.filter((e) => e !== 'accepted')) {
      expect(() => transition('proposed', event)).toThrow();
    }
    // Every reachable state is one of the four; none denies access.
    for (const state of vocabulary) {
      for (const event of anyEvent) {
        try {
          const next = transition(state, event);
          expect(vocabulary).toContain(next);
          expect(educationAccessAffectedByPaymentState(next)).toBe(false);
        } catch {
          // a forbidden edge stays forbidden
        }
      }
    }

    // --- the real service ---
    const world = planWorld();
    const proposer = planPrincipal();
    const proposed = await world.service.propose(proposer, {
      intent_id: INTENT_1,
      student_id: STUDENT,
      payer_ref: PAYER_REF,
      currency: 'USD',
      installments: INSTALLMENTS,
    });
    expect(proposed.state).toBe('proposed');
    expect(world.events.map((e) => e.event)).toEqual(['proposed']);
    expect(derivePlanState(['proposed'])).toBe('proposed');

    // Silence (and staff) cannot accept: only the payer's own recorded act.
    await expect(
      world.service.accept(proposer, proposed.id, { intent_id: INTENT_2 }),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_SAME_ACTOR });
    expect(world.events.map((e) => e.event)).toEqual(['proposed']);

    // A missed instalment on a merely proposed plan is refused, not reviewed.
    await expect(
      world.service.missed(proposer, proposed.id, {
        intent_id: INTENT_3,
        due_on: '2026-12-01',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_STATE_INVALID });

    const agreed = await world.service.accept(
      principal({ operationId: 'finance.plan.accept', actorId: PAYER_USER }),
      proposed.id,
      { intent_id: INTENT_2 },
    );
    expect(agreed.state).toBe('agreed');

    // A missed instalment opens REVIEW; it never terminates the plan or access.
    const review = await world.service.missed(proposer, proposed.id, {
      intent_id: INTENT_3,
      due_on: '2026-12-01',
    });
    expect(review.state).toBe('review');
    expect(educationAccessAffectedByPaymentState(review.state)).toBe(false);

    // Renegotiation supersedes and appends a fresh proposal: prior terms are
    // untouched and the successor needs its own acceptance.
    const before = structuredClone(world.agreements[0]);
    const renegotiated = await world.service.renegotiate(
      proposer,
      proposed.id,
      {
        intent_id: INTENT_4,
        installments: [{ due_on: '2027-02-01', amount: '100.00' }],
      },
    );
    expect(renegotiated.state).toBe('superseded');
    expect(world.agreements[0]).toEqual(before);
    expect(world.agreements[1]).toMatchObject({
      supersedes_id: proposed.id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
    expect(
      world.events
        .filter((e) => e.agreement_id === world.agreements[1].id)
        .map((e) => e.event),
    ).toEqual(['proposed']);

    // Every plan event is audited in the same transaction, opaque ids only.
    expect(world.audits.map((a) => a.action)).toEqual([
      'finance.plan.proposed',
      'finance.plan.accepted',
      'finance.plan.missed_installment',
      'finance.plan.renegotiated',
    ]);
    for (const audit of world.audits) {
      expect(audit.tenant_id).toBe(TENANT);
      expect(JSON.stringify(audit.changes)).not.toMatch(
        /RCPT|@"|payer|amount/i,
      );
    }

    // Every applicable query kept its explicit tenant predicate, and every
    // plan-table query kept the leaf-school predicate too (Prisma bypasses RLS).
    expect(world.queries.length).toBeGreaterThan(0);
    for (const query of world.queries) {
      expect(query.where.tenant_id).toBe(TENANT);
      if (query.model.startsWith('finance_plan_')) {
        expect(query.where.organization_id).toBe(SCHOOL);
      }
    }

    // A principal at another leaf school cannot load this plan at all.
    await expect(
      world.service.missed(
        planPrincipal({ organizationId: OTHER_SCHOOL }),
        proposed.id,
        { intent_id: INTENT_5, due_on: '2026-12-01' },
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND });
  });
});

describe('BP-FINANCE-VERIFICATION-001 US-18.8 NOT_PROVEN (mutation receipts for every competing-effect family are unrecorded; see the inner title) competing effects are named but not proven', () => {
  it('BP-FINANCE-VERIFICATION-001 US-18.8 NOT_PROVEN (mutation receipts for every competing-effect family are unrecorded, and no live/sandbox result may stand in for them): each competing-effect family is named by id and an unproven family blocks completion', () => {
    const byId = (id: string): AcceptanceBoundary => {
      const found = FINANCE_ACCEPTANCE_MATRIX.find((b) => b.id === id);
      expect(found).toBeDefined();
      return found as AcceptanceBoundary;
    };
    expect(byId('FAM-01').boundary).toContain('duplicate');
    expect(byId('FAM-02').boundary).toContain('wrong scope');
    expect(byId('FAM-03').boundary).toContain('callback forgery');
    expect(byId('FAM-04').boundary).toContain('race');
    expect(byId('FAM-05').boundary).toContain('partial paging');
    expect(byId('FAM-06').boundary).toContain('revocation');

    // Ids are unique: one family cannot be counted twice to look complete.
    expect(new Set(FINANCE_ACCEPTANCE_MATRIX.map((b) => b.id)).size).toBe(
      FINANCE_ACCEPTANCE_MATRIX.length,
    );
    // Mocks and sandbox results stay labelled and establish no live settlement.
    for (const boundary of FINANCE_ACCEPTANCE_MATRIX) {
      expect(['UNIT_MOCK', 'REAL_POSTGRES', 'SANDBOX']).toContain(
        boundary.evidenceKind,
      );
      expect(boundary.evidenceKind).not.toBe('REAL_POSTGRES');
    }
    // No family carries a mutation receipt, so nothing here can be called done.
    expect(FINANCE_ACCEPTANCE_MATRIX.filter((b) => b.receipt !== null)).toEqual(
      [],
    );
    expect(matrixComplete()).toBe(false);

    // The race family alone is enough to block completion.
    const allRecorded = FINANCE_ACCEPTANCE_MATRIX.map(
      (b): AcceptanceBoundary => ({ ...b, mutation: 'RECORDED', receipt: 'r' }),
    );
    expect(matrixComplete(allRecorded)).toBe(true);
    expect(
      matrixComplete(
        allRecorded.map((b) =>
          b.id === 'FAM-04' ? { ...b, receipt: null } : b,
        ),
      ),
    ).toBe(false);
    expect(
      matrixComplete(
        allRecorded.map((b) =>
          b.id === 'FAM-04' ? { ...b, mutation: 'PENDING' } : b,
        ),
      ),
    ).toBe(false);
  });
});
