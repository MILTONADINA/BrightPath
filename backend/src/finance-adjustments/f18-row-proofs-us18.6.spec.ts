import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { FinancePlanAgreementsService } from './finance-plan-agreements.service';
import { derivePlanState, transition } from './finance-plan-state.helper';
import {
  FINANCE_DEFAULT_DISABLED_ACTIONS,
  collectionActionPermitted,
  educationAccessAffectedByPaymentState,
} from './finance-controls.contract';
import {
  findFinanceAdjustmentsOperation,
  isFinanceAdjustmentsOperationAdmitted,
} from './finance-adjustments.catalogue';
import {
  OTHER_SCHOOL,
  SCHOOL,
  STUDENT,
  TENANT,
  principal,
} from './rows/row-fixtures';

/**
 * US-18.6 row proof: debt actions and payment plans are separate governed
 * operations with education safeguards (BP-FINANCE-DEBT-ACTION-001,
 * BP-FINANCE-PAYMENT-PLAN-001).
 *
 * The plan agreement state is DERIVED from the append-only event log, so a
 * proposal or silence never creates agreement, a missed instalment opens
 * review (never a loss of access), and renegotiation supersedes without
 * rewriting the prior terms.
 */

type Row = Record<string, unknown>;

const PAYER_USER = '0f9b1c44-1111-4444-8444-000000000001';
const PAYER_REF = '0f9b1c44-2222-4444-8444-000000000002';

const INTENTS = {
  propose: 'a1111111-1111-4111-8111-111111111111',
  accept: 'a2222222-2222-4222-8222-222222222222',
  missed: 'a3333333-3333-4333-8333-333333333333',
  renegotiate: 'a4444444-4444-4444-8444-444444444444',
};

const INSTALLMENTS = [
  { due_on: '2026-12-01', amount: '60.00' },
  { due_on: '2027-01-01', amount: '40.00' },
];

function matches(row: Row, where: Row | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, value]) =>
    value === undefined ? true : row[key] === value,
  );
}

function planWorld() {
  const agreements: Row[] = [];
  const events: Row[] = [];
  const audits: Row[] = [];
  let sequence = 0;

  const api = () => ({
    students: {
      findFirst: async ({ where }: { where?: Row }) =>
        matches(
          { id: STUDENT, tenant_id: TENANT, organization_id: SCHOOL },
          where,
        )
          ? { id: STUDENT }
          : null,
    },
    student_guardians: {
      findFirst: async ({ where }: { where?: Row }) =>
        matches(
          {
            id: 'link-1',
            tenant_id: TENANT,
            student_id: STUDENT,
            guardian_id: PAYER_REF,
          },
          where,
        )
          ? { id: 'link-1' }
          : null,
    },
    guardians: {
      findFirst: async ({ where }: { where?: Row }) =>
        matches(
          { id: PAYER_REF, tenant_id: TENANT, user_id: PAYER_USER },
          where,
        )
          ? { user_id: PAYER_USER }
          : null,
    },
    finance_plan_agreements: {
      findFirst: async ({ where }: { where?: Row }) =>
        agreements.find((row) => matches(row, where)) ?? null,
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
      findFirst: async ({ where }: { where?: Row }) =>
        events.find((row) => matches(row, where)) ?? null,
      findMany: async ({ where }: { where?: Row }) =>
        events
          .filter((row) => matches(row, where))
          .sort(
            (a, b) =>
              (a.created_at as Date).getTime() -
              (b.created_at as Date).getTime(),
          )
          .map((row) => ({ event: row.event })),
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
    service: new FinancePlanAgreementsService(prisma as never),
  };
}

const staff = () =>
  principal({ operationId: 'finance.plan_agreement.propose' });

function caughtBy(run: () => Promise<unknown>): Promise<unknown> {
  return run().then(
    () => {
      throw new Error('expected a refusal, but the call resolved');
    },
    (error: unknown) => error,
  );
}

describe('US-18.6 debt actions and payment plans are separate governed operations with education safeguards', () => {
  it('no state edge lets silence or a late payment agree, terminate the plan or touch education access', () => {
    expect(derivePlanState(['proposed'])).toBe('proposed');
    expect(transition('proposed', 'accepted')).toBe('agreed');
    // Silence is not agreement: nothing but the payer's own `accepted` event
    // leaves `proposed`, and no event is a timeout or "deemed accepted".
    expect(() => transition('proposed', 'missed_installment')).toThrow();
    expect(() => transition('proposed', 'renegotiated')).toThrow();
    expect(transition('agreed', 'missed_installment')).toBe('review');
    expect(transition('review', 'missed_installment')).toBe('review');
    expect(transition('review', 'renegotiated')).toBe('superseded');
    // A superseded agreement has no onward edge at all.
    expect(() => transition('superseded', 'accepted')).toThrow();
    expect(() => transition('superseded', 'missed_installment')).toThrow();
    // No payment state is an input to an access decision.
    for (const state of ['proposed', 'agreed', 'review', 'superseded']) {
      expect(educationAccessAffectedByPaymentState(state)).toBe(false);
    }
    // Every separate debt action is disabled by default and no activation
    // operation exists, so complete evidence on an approved policy still
    // authorises nothing.
    expect([...FINANCE_DEFAULT_DISABLED_ACTIONS]).toContain('reminder');
    expect([...FINANCE_DEFAULT_DISABLED_ACTIONS]).toContain('payment_plan');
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
  });

  it('a proposal stays a proposal, only the payer can accept, a missed instalment opens review, and renegotiation preserves the prior terms', async () => {
    const world = planWorld();
    const proposed = await world.service.propose(staff(), {
      intent_id: INTENTS.propose,
      student_id: STUDENT,
      payer_ref: PAYER_REF,
      currency: 'USD',
      installments: INSTALLMENTS,
    });
    expect(proposed.state).toBe('proposed');
    expect(world.events.map((event) => event.event)).toEqual(['proposed']);

    // Staff cannot accept on the payer's behalf, and a missed instalment on a
    // merely proposed plan is refused rather than silently reviewed.
    await expect(
      world.service.accept(staff(), proposed.id, {
        intent_id: INTENTS.accept,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_SAME_ACTOR });
    await expect(
      world.service.missed(staff(), proposed.id, {
        intent_id: INTENTS.missed,
        due_on: '2026-12-01',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_STATE_INVALID });
    expect(world.events.map((event) => event.event)).toEqual(['proposed']);

    const agreed = await world.service.accept(
      principal({
        operationId: 'finance.plan_agreement.accept',
        actorId: PAYER_USER,
      }),
      proposed.id,
      { intent_id: INTENTS.accept },
    );
    expect(agreed.state).toBe('agreed');

    const reviewed = await world.service.missed(staff(), proposed.id, {
      intent_id: INTENTS.missed,
      due_on: '2026-12-01',
    });
    expect(reviewed.state).toBe('review');
    expect(educationAccessAffectedByPaymentState(reviewed.state)).toBe(false);

    const before = structuredClone(world.agreements[0]);
    const renegotiated = await world.service.renegotiate(staff(), proposed.id, {
      intent_id: INTENTS.renegotiate,
      installments: [{ due_on: '2027-02-01', amount: '100.00' }],
    });
    expect(renegotiated.state).toBe('superseded');
    // The prior agreement row is untouched; the successor carries new terms.
    expect(world.agreements[0]).toEqual(before);
    expect(world.agreements[1]).toMatchObject({
      supersedes_id: proposed.id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
    expect(
      world.events
        .filter((event) => event.agreement_id === world.agreements[1].id)
        .map((event) => event.event),
    ).toEqual(['proposed']);

    // A superseded agreement cannot be renegotiated again.
    await expect(
      world.service.renegotiate(staff(), proposed.id, {
        intent_id: 'a5555555-5555-4555-8555-555555555555',
        installments: [{ due_on: '2027-03-01', amount: '100.00' }],
      }),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_STATE_INVALID });

    // Every plan event is audited with opaque identifiers only.
    expect(world.audits.map((audit) => audit.action)).toEqual([
      'finance.plan.proposed',
      'finance.plan.accepted',
      'finance.plan.missed_installment',
      'finance.plan.renegotiated',
    ]);
  });

  it('a plan at another leaf school is not found, and the plan operations cannot be switched on by a profile or a role', async () => {
    const world = planWorld();
    const proposed = await world.service.propose(staff(), {
      intent_id: INTENTS.propose,
      student_id: STUDENT,
      payer_ref: PAYER_REF,
      currency: 'USD',
      installments: INSTALLMENTS,
    });
    const foreign = await caughtBy(() =>
      world.service.missed(
        principal({
          operationId: 'finance.plan_agreement.missed',
          organizationId: OTHER_SCHOOL,
        }),
        proposed.id,
        { intent_id: INTENTS.missed, due_on: '2026-12-01' },
      ),
    );
    expect(foreign).toBeInstanceOf(DomainException);
    expect((foreign as DomainException).code).toBe(
      ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
    );

    const proposeOp = findFinanceAdjustmentsOperation(
      'finance.plan_agreement.propose',
    );
    expect(proposeOp).toBeDefined();
    expect(proposeOp?.release).toBe('DISABLED');
    // The row's global-acceptance cells are PENDING (FULL_SCOPE_PROPOSAL_
    // UNAPPROVED), so even a synthetic ENABLED release with every legacy
    // writer disposed still does not admit the operation.
    expect(proposeOp?.globalAc).toContain('PENDING');
    expect(isFinanceAdjustmentsOperationAdmitted(proposeOp!, true)).toBe(false);
    expect(
      isFinanceAdjustmentsOperationAdmitted(
        { ...proposeOp!, release: 'ENABLED' },
        true,
      ),
    ).toBe(false);
    // Both predicates bite: with every cell APPLIES it is admitted only when
    // the FR-028 disposal precondition also holds.
    const allApplies = proposeOp!.globalAc.map(() => 'APPLIES' as const);
    expect(
      isFinanceAdjustmentsOperationAdmitted(
        { ...proposeOp!, release: 'ENABLED', globalAc: allApplies },
        false,
      ),
    ).toBe(false);
    expect(
      isFinanceAdjustmentsOperationAdmitted(
        { ...proposeOp!, release: 'ENABLED', globalAc: allApplies },
        true,
      ),
    ).toBe(true);
  });

  // skip-ledger: finance-S2
  it.todo(
    'NOT_PROVEN US-18.6: the FR-026 referral bullet is not built — no payment-plan referral record or minimum-field allowlist exists in this backend, so "only the separately authorized minimum referral fields are disclosed" and its revocation cannot be observed',
  );
});
