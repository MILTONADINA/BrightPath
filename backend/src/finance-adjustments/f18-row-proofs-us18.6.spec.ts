import { Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { FINANCE_ADJUSTMENTS_LIST_A } from '../auth/role-grants/role-grant-module-adapters';
import { FinanceAdjustmentsAdmissionGuard } from './finance-adjustments-admission.guard';
import { FinancePlanReferralsController } from './finance-plan-referrals.controller';
import { FinanceAdjustmentsCreateReferralDto } from './dto/finance-adjustments-referral.dto';
import { REFERRAL_DISCLOSURE_FIELDS } from './finance-plan-referral.helper';
import {
  OTHER_TENANT,
  PLAN,
  FOREIGN_PLAN,
  RECIPIENT,
  REFERRAL_INTENT,
  REVOKE_INTENT,
  SOMEONE_ELSE,
  referralWorld,
} from './rows/referral-fixtures';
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
  CORRECTION,
  OTHER_SCHOOL,
  PREPARER,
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

  const REQ =
    'BP-FINANCE-PAYMENT-PLAN-001 BP-FINANCE-PAYMENT-PLAN-AC-001 FR-026 US-18.6';
  const authoriser = (operationId = 'finance.plan_referral.create') =>
    principal({ operationId, actorId: PREPARER });
  const recipient = (over: Record<string, string> = {}) =>
    principal({
      operationId: 'finance.plan_referral.read',
      actorId: RECIPIENT,
      ...over,
    });
  const referralBody = (over: Record<string, unknown> = {}) => ({
    intent_id: REFERRAL_INTENT,
    purpose: 'support' as const,
    recipient_id: RECIPIENT,
    ...over,
  });

  it(`${REQ} referral: one record names tenant, school, plan, purpose, recipient, the authority that allowed it, created time and intent, and is audited`, async () => {
    const world = referralWorld();
    const made = await world.service.create(authoriser(), PLAN, referralBody());
    expect(world.referrals).toHaveLength(1);
    expect(world.referrals[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      agreement_id: PLAN,
      purpose: 'support',
      recipient_id: RECIPIENT,
      authorised_by: PREPARER,
      intent_id: REFERRAL_INTENT,
      // Server-derived from the catalogue operation, never from the body.
      authority_capability: 'finance.plan.agree',
    });
    expect(made).toMatchObject({
      id: world.referrals[0].id,
      agreement_id: PLAN,
      purpose: 'support',
      recipient_id: RECIPIENT,
      authority_capability: 'finance.plan.agree',
      revoked_at: null,
      replayed: false,
    });
    expect(made.created_at).toBe(
      (world.referrals[0].created_at as Date).toISOString(),
    );
    expect(world.audits).toEqual([
      expect.objectContaining({
        action: 'finance.plan_referral.created',
        resource_type: 'finance_plan_referral',
        resource_id: world.referrals[0].id,
        tenant_id: TENANT,
        user_id: PREPARER,
      }),
    ]);
  });

  it(`${REQ} referral: the recipient reads exactly the allowlisted minimum fields and no payer, family, installment, balance or plan-term value`, async () => {
    const world = referralWorld();
    const made = await world.service.create(authoriser(), PLAN, referralBody());
    const read = await world.service.read(recipient(), made.id);
    expect(Object.keys(read).sort()).toEqual(
      [...REFERRAL_DISCLOSURE_FIELDS].sort(),
    );
    expect(read).toEqual({
      referral_id: made.id,
      purpose: 'support',
      student_id: STUDENT,
      created_at: made.created_at,
    });
    const wire = JSON.stringify(read);
    for (const secret of [PAYER_REF, 'USD', '10000', '2026-12-01', PLAN]) {
      expect(wire).not.toContain(secret);
    }
  });

  it(`${REQ} referral: only the named recipient of an unrevoked referral in the same tenant and school reads it, and every refusal is the one uniform not-found`, async () => {
    const world = referralWorld();
    const made = await world.service.create(authoriser(), PLAN, referralBody());
    const refusals = await Promise.all(
      [
        world.service.read(recipient({ actorId: SOMEONE_ELSE }), made.id),
        world.service.read(recipient({ actorId: PREPARER }), made.id),
        world.service.read(
          recipient({ organizationId: OTHER_SCHOOL }),
          made.id,
        ),
        world.service.read(recipient({ tenantId: OTHER_TENANT }), made.id),
        world.service.read(recipient(), CORRECTION),
      ].map((call) => caughtBy(() => call)),
    );
    for (const refusal of refusals) {
      expect(refusal).toBeInstanceOf(DomainException);
      expect((refusal as DomainException).code).toBe(
        ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
      );
      expect((refusal as DomainException).message).toBe(
        (refusals[0] as DomainException).message,
      );
    }
    expect(world.audits.map((audit) => audit.action)).toEqual([
      'finance.plan_referral.created',
    ]);
  });

  it(`${REQ} referral: revocation ends the recipient's read at once, is audited, and a second revocation is refused while a retry replays`, async () => {
    const world = referralWorld();
    const made = await world.service.create(authoriser(), PLAN, referralBody());
    await expect(
      world.service.read(recipient(), made.id),
    ).resolves.toMatchObject({ referral_id: made.id });
    const revoker = authoriser('finance.plan_referral.revoke');
    const revoked = await world.service.revoke(revoker, made.id, {
      intent_id: REVOKE_INTENT,
    });
    expect(revoked.revoked_at).toBe(
      (world.revocations[0].created_at as Date).toISOString(),
    );
    // The very next read is refused: nothing is cached between requests.
    await expect(
      world.service.read(recipient(), made.id),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND });
    expect(world.audits.map((audit) => audit.action)).toEqual([
      'finance.plan_referral.created',
      'finance.plan_referral.read',
      'finance.plan_referral.revoked',
    ]);
    expect(world.audits[2]).toMatchObject({
      resource_id: made.id,
      user_id: PREPARER,
    });
    // The same intent replays the one revocation; a new intent is refused.
    const replay = await world.service.revoke(revoker, made.id, {
      intent_id: REVOKE_INTENT,
    });
    expect(replay).toMatchObject({
      replayed: true,
      revoked_at: revoked.revoked_at,
    });
    await expect(
      world.service.revoke(revoker, made.id, { intent_id: INTENTS.accept }),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_STATE_INVALID });
    expect(world.revocations).toHaveLength(1);
    await expect(
      world.service.revoke(
        { ...revoker, organizationId: OTHER_SCHOOL },
        made.id,
        { intent_id: INTENTS.missed },
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND });
  });

  it(`${REQ} referral: creating, refusing and revoking a referral writes only referral and audit rows, so the agreed plan history and the learner's school access are unchanged`, async () => {
    const world = referralWorld();
    const plansBefore = structuredClone(world.agreements);
    const eventsBefore = structuredClone(world.events);
    expect(derivePlanState(world.events.map((e) => e.event as never))).toBe(
      'agreed',
    );
    const made = await world.service.create(authoriser(), PLAN, referralBody());
    // Denials leave nothing behind.
    await caughtBy(() =>
      world.service.create(
        authoriser(),
        FOREIGN_PLAN,
        referralBody({ intent_id: INTENTS.missed }),
      ),
    );
    await caughtBy(() =>
      world.service.read(recipient({ actorId: SOMEONE_ELSE }), made.id),
    );
    await world.service.revoke(
      authoriser('finance.plan_referral.revoke'),
      made.id,
      {
        intent_id: REVOKE_INTENT,
      },
    );
    expect(new Set(world.writes)).toEqual(
      new Set([
        'finance_plan_referrals',
        'finance_plan_referral_revocations',
        'audit_logs',
      ]),
    );
    expect(world.agreements).toEqual(plansBefore);
    expect(world.events).toEqual(eventsBefore);
    expect(derivePlanState(world.events.map((e) => e.event as never))).toBe(
      'agreed',
    );
    expect(educationAccessAffectedByPaymentState('agreed')).toBe(false);
  });

  it(`${REQ} referral: a plan at another school, or a recipient equal to the authoriser, is refused before any fact exists`, async () => {
    const world = referralWorld();
    await expect(
      world.service.create(authoriser(), FOREIGN_PLAN, referralBody()),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND });
    await expect(
      world.service.create(
        authoriser(),
        PLAN,
        referralBody({ recipient_id: PREPARER }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_SAME_ACTOR });
    await expect(
      world.service.create(
        principal({ operationId: 'unregistered.operation' }),
        PLAN,
        referralBody(),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_CAPABILITY_DENIED });
    expect(world.referrals).toHaveLength(0);
    expect(world.audits).toHaveLength(0);
  });

  it(`${REQ} referral: durable idempotency returns the one referral on a retry, refuses the same intent for a different body or plan, and replays the winner of a lost race`, async () => {
    const world = referralWorld();
    const first = await world.service.create(
      authoriser(),
      PLAN,
      referralBody(),
    );
    const retry = await world.service.create(
      authoriser(),
      PLAN,
      referralBody(),
    );
    expect(retry).toMatchObject({ id: first.id, replayed: true });
    expect(world.referrals).toHaveLength(1);
    expect(world.audits).toHaveLength(1);
    await expect(
      world.service.create(
        authoriser(),
        PLAN,
        referralBody({ purpose: 'aid' }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_INTENT_REUSED });
    await expect(
      world.service.create(authoriser(), FOREIGN_PLAN, referralBody()),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_INTENT_REUSED });
    // A concurrent identical request that loses the unique race replays the winner.
    const racing = referralWorld();
    const [a, b] = await Promise.all([
      racing.service.create(authoriser(), PLAN, referralBody()),
      racing.service.create(authoriser(), PLAN, referralBody()),
    ]);
    expect(a.id).toBe(b.id);
    expect(racing.referrals).toHaveLength(1);
  });

  it(`${REQ} referral: the body is a closed vocabulary with no scope, authority or allowlist field a client could widen`, async () => {
    const check = (body: Record<string, unknown>) =>
      validate(plainToInstance(FinanceAdjustmentsCreateReferralDto, body), {
        whitelist: true,
        forbidNonWhitelisted: true,
      }).then((errors) => errors.length);
    expect(await check(referralBody())).toBe(0);
    expect(
      await check(referralBody({ purpose: 'counseling' })),
    ).toBeGreaterThan(0);
    expect(
      await check(referralBody({ recipient_id: 'not-a-uuid' })),
    ).toBeGreaterThan(0);
    for (const extra of [
      'authority_capability',
      'organization_id',
      'tenant_id',
      'fields',
      'authorised_by',
    ]) {
      expect(await check(referralBody({ [extra]: 'x' }))).toBeGreaterThan(0);
    }
  });

  it(`${REQ} referral: the three referral operations are catalogued, dark, grant-gated by deny-by-default and answer the single disabled response`, async () => {
    const expected = {
      'finance.plan_referral.create': ['POST', 'finance.plan.agree'],
      'finance.plan_referral.revoke': ['POST', 'finance.plan.agree'],
      'finance.plan_referral.read': ['GET', 'finance.plan.referral.read'],
    } as const;
    for (const [id, [method, capability]] of Object.entries(expected)) {
      const operation = findFinanceAdjustmentsOperation(id);
      expect(operation).toMatchObject({
        row: 'BP-FINANCE-PAYMENT-PLAN-001',
        method,
        capability,
        release: 'DISABLED',
        idempotency: method === 'GET' ? 'NONE' : 'ZERO_OR_ONE',
      });
      expect(isFinanceAdjustmentsOperationAdmitted(operation!, true)).toBe(
        false,
      );
      // No role grants any of them until OWNER-GRANT-001 registers a list A row.
      expect(FINANCE_ADJUSTMENTS_LIST_A[id]).toBeUndefined();
    }
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const guard = new FinanceAdjustmentsAdmissionGuard(
      new Reflector(),
      {} as never,
    );
    const controller = FinancePlanReferralsController.prototype;
    for (const handler of [
      controller.create,
      controller.revoke,
      controller.read,
    ]) {
      await expect(
        guard.canActivate({
          getHandler: () => handler,
          switchToHttp: () => ({ getRequest: () => ({}) }),
        } as never),
      ).rejects.toMatchObject({ code: ErrorCode.RELEASE_OPERATION_DISABLED });
    }
  });

  it(`${REQ} referral: each handler delegates its path id, body and server principal to the referral service`, () => {
    const service = {
      create: jest.fn(() => 'created'),
      revoke: jest.fn(() => 'revoked'),
      read: jest.fn(() => 'read'),
    };
    const controller = new FinancePlanReferralsController(service as never);
    const p = authoriser();
    expect(controller.create(p, PLAN, referralBody())).toBe('created');
    expect(service.create).toHaveBeenCalledWith(p, PLAN, referralBody());
    expect(controller.revoke(p, PLAN, { intent_id: REVOKE_INTENT })).toBe(
      'revoked',
    );
    expect(service.revoke).toHaveBeenCalledWith(p, PLAN, {
      intent_id: REVOKE_INTENT,
    });
    expect(controller.read(p, PLAN)).toBe('read');
    expect(service.read).toHaveBeenCalledWith(p, PLAN);
  });
});
