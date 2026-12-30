import { Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { FINANCE_ADJUSTMENTS_LIST_A } from '../auth/role-grants/role-grant-module-adapters';
import { FinanceAdjustmentsAdmissionGuard } from './finance-adjustments-admission.guard';
import { AidSponsorCreditsController } from './aid-sponsor-credits.controller';
import { FinanceAdjustmentsSponsorCreditQueryDto } from './dto/finance-adjustments-sponsor-credit.dto';
import { SPONSOR_CREDIT_FIELDS } from './aid-sponsor-credits.helper';
import {
  AWARD,
  L,
  OTHER_SPONSOR,
  SPONSOR,
  query,
  sponsorWorld,
  uuid,
} from './rows/sponsor-credit-fixtures';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AidIntakeService } from './aid-intake.service';
import { AidAwardsService } from './aid-awards.service';
import { AidAppealsService } from './aid-appeals.service';
import {
  FINANCE_ADJUSTMENTS_OPERATIONS,
  findFinanceAdjustmentsOperation,
  isFinanceAdjustmentsOperationAdmitted,
} from './finance-adjustments.catalogue';
import {
  APPLICATION,
  APPEAL,
  CONFLICTED,
  DECISION,
  POLICY,
  THIRD,
  applicationRow,
  decisionRow,
  policyRow,
} from './rows/aid-fixtures';
import {
  APPROVER,
  INVOICE,
  INTENT,
  OTHER_SCHOOL,
  PREPARER,
  SCHOOL,
  STUDENT,
  TENANT,
  principal,
  prismaMock,
  type PrismaMock,
} from './rows/row-fixtures';

/**
 * US-18.7 row proof: aid runs as separate policy, application, decision,
 * award-credit and appeal states (BP-AID-POLICY-001, BP-AID-APPLICATION-001,
 * BP-AID-DECISION-001, BP-AID-CREDIT-001, BP-AID-APPEAL-001).
 *
 * Sensitive evidence never creates an award, an award credit is its own exact
 * ledger fact and never an invoice-balance edit, and an appeal appends a new
 * decision fact while the original decision row is never rewritten.
 */

const INTENTS = {
  application: 'b1111111-1111-4111-8111-111111111111',
  decision: 'b2222222-2222-4222-8222-222222222222',
  credit: 'b3333333-3333-4333-8333-333333333333',
  appeal: 'b4444444-4444-4444-8444-444444444444',
  appealDecision: 'b5555555-5555-4555-8555-555555555555',
};

function policyDto(overrides: Record<string, unknown> = {}) {
  return {
    intent_id: INTENT,
    name: 'Term hardship fund',
    eligibility_ref: 'eligibility-v1',
    prohibited_proxies: ['model_score', 'disability'],
    appeal_policy_ref: 'appeal-v1',
    appeal_window_days: 14,
    currency: 'KES',
    budget: '1000.00',
    applications_open_from: '2026-01-01T00:00:00.000Z',
    applications_close_at: '2026-12-31T00:00:00.000Z',
    ...overrides,
  };
}

function applicationDto(overrides: Record<string, unknown> = {}) {
  return {
    intent_id: INTENTS.application,
    policy_id: POLICY,
    student_id: STUDENT,
    evidence_refs: ['disability-certificate-1', 'bereavement-letter-1'],
    conflicted_reviewer_ids: [CONFLICTED],
    ...overrides,
  };
}

function decisionDto(overrides: Record<string, unknown> = {}) {
  return {
    intent_id: INTENTS.decision,
    application_id: APPLICATION,
    outcome: 'award' as const,
    award: '500.00',
    reason: 'Household income meets the published eligibility rule',
    notice_ref: 'notice-1',
    ...overrides,
  };
}

function creditDto(overrides: Record<string, unknown> = {}) {
  return {
    intent_id: INTENTS.credit,
    decision_id: DECISION,
    obligation_id: INVOICE,
    amount: '100.00',
    currency: 'KES',
    ...overrides,
  };
}

function appealDto(overrides: Record<string, unknown> = {}) {
  return {
    intent_id: INTENTS.appeal,
    decision_id: DECISION,
    grounds: 'The income evidence was assessed against the wrong term',
    evidence_refs: ['payslip-1'],
    ...overrides,
  };
}

function refusal(run: () => Promise<unknown>): Promise<unknown> {
  return run().then(
    () => {
      throw new Error('expected a refusal, but the call resolved');
    },
    (error: unknown) => error,
  );
}

function expectCode(error: unknown, code: ErrorCode): void {
  expect(error).toBeInstanceOf(DomainException);
  expect((error as DomainException).code).toBe(code);
}

/** The locked-decision and locked-policy row reads return the row. */
function withLockedRows(prisma: PrismaMock, id: string): void {
  prisma.$queryRaw.mockResolvedValue([{ id }]);
}

describe('US-18.7 aid is separate evidence, decision, award and appeal states', () => {
  it('every aid state is its own catalogue operation and none can be switched on by a profile cell or a role', () => {
    const aid = FINANCE_ADJUSTMENTS_OPERATIONS.filter((op) =>
      op.id.startsWith('aid.'),
    );
    expect(aid.map((op) => op.id)).toEqual([
      'aid.policy.publish',
      'aid.application.submit',
      'aid.decision.record',
      'aid.credit.apply',
      'aid.award.sponsor_link',
      'aid.award.sponsor_link_revoke',
      'aid.credit.sponsor_read',
      'aid.appeal.submit',
      'aid.appeal.decide',
    ]);
    for (const op of aid) {
      expect(op.release).toBe('DISABLED');
    }
  });

  it('a policy is published as a new version only under a complete eligibility, appeal and budget contract', async () => {
    const prisma = prismaMock();
    prisma.aid_policies.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(policyRow())
      .mockResolvedValueOnce(null);
    prisma.aid_policies.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) => ({
        id: POLICY,
        ...data,
      }),
    );
    const published = await new AidIntakeService(prisma as never).publishPolicy(
      principal({ operationId: 'aid.policy.publish' }),
      policyDto({ supersedes_id: POLICY }),
    );
    expect(published).toMatchObject({ record: 'policy', state: 'published' });
    // A superseding publication is the next version and carries the exact
    // budget, currency and prohibited proxies of the reviewed text.
    expect(prisma.aid_policies.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      version: 2,
      supersedes_id: POLICY,
      currency: 'KES',
      budget_minor: 100000n,
      prohibited_proxies: ['model_score', 'disability'],
      published_by: PREPARER,
    });
    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'aid.policy.published' }),
    });

    // An empty application window is refused before any policy exists.
    const emptyPrisma = prismaMock();
    const empty = await refusal(() =>
      new AidIntakeService(emptyPrisma as never).publishPolicy(
        principal({ operationId: 'aid.policy.publish' }),
        policyDto({ applications_close_at: '2025-12-31T00:00:00.000Z' }),
      ),
    );
    expectCode(empty, ErrorCode.FINANCE_POLICY_REQUIRED);
    expect(emptyPrisma.aid_policies.create).not.toHaveBeenCalled();
  });

  it('an application under sensitive evidence creates no award, and a closed window or superseded policy is refused', async () => {
    const prisma = prismaMock();
    prisma.aid_policies.findFirst
      .mockResolvedValueOnce(policyRow())
      .mockResolvedValueOnce(null);
    prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
    prisma.aid_applications.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) => ({
        id: APPLICATION,
        ...data,
      }),
    );

    const intake = new AidIntakeService(prisma as never);
    const submitted = await intake.submitApplication(
      principal({ operationId: 'aid.application.submit' }),
      applicationDto(),
      new Date('2026-11-01T00:00:00.000Z'),
    );
    expect(submitted.record).toBe('application');
    expect(submitted.state).toBe('submitted');
    // The evidence is stored as opaque references and nothing else: no
    // decision, no award and no eligibility inference is created.
    expect(prisma.aid_decisions.create).not.toHaveBeenCalled();
    expect(prisma.aid_credits.create).not.toHaveBeenCalled();
    expect(prisma.aid_applications.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      policy_id: POLICY,
      student_id: STUDENT,
      submitted_by: PREPARER,
    });
    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'aid.application.submitted' }),
    });

    // A closed application window is refused before any application exists.
    const closedPrisma = prismaMock();
    closedPrisma.aid_policies.findFirst
      .mockResolvedValueOnce(policyRow())
      .mockResolvedValueOnce(null);
    closedPrisma.students.findFirst.mockResolvedValue({ id: STUDENT });
    const closed = await refusal(() =>
      new AidIntakeService(closedPrisma as never).submitApplication(
        principal({ operationId: 'aid.application.submit' }),
        applicationDto(),
        new Date('2027-01-15T00:00:00.000Z'),
      ),
    );
    expectCode(closed, ErrorCode.FINANCE_STATE_INVALID);
    expect(closedPrisma.aid_applications.create).not.toHaveBeenCalled();

    // A superseded policy is a stale base: the application cannot be created.
    const stalePrisma = prismaMock();
    stalePrisma.aid_policies.findFirst
      .mockResolvedValueOnce(policyRow())
      .mockResolvedValueOnce({ id: 'successor' });
    const stale = await refusal(() =>
      new AidIntakeService(stalePrisma as never).submitApplication(
        principal({ operationId: 'aid.application.submit' }),
        applicationDto(),
        new Date('2026-11-01T00:00:00.000Z'),
      ),
    );
    expectCode(stale, ErrorCode.FINANCE_STALE_BASE);
    expect(stalePrisma.aid_applications.create).not.toHaveBeenCalled();
  });

  it('a decision refuses a conflicted reviewer, an award/outcome mismatch and an award above the remaining budget', async () => {
    const conflictedPrisma = prismaMock();
    conflictedPrisma.aid_applications.findFirst.mockResolvedValue(
      applicationRow(),
    );
    const conflicted = await refusal(() =>
      new AidAwardsService(conflictedPrisma as never).decide(
        principal({
          operationId: 'aid.decision.record',
          actorId: CONFLICTED,
        }),
        decisionDto(),
      ),
    );
    expectCode(conflicted, ErrorCode.AID_REVIEWER_CONFLICT);
    expect(conflictedPrisma.aid_decisions.create).not.toHaveBeenCalled();

    const mismatchPrisma = prismaMock();
    mismatchPrisma.aid_applications.findFirst.mockResolvedValue(
      applicationRow(),
    );
    mismatchPrisma.aid_policies.findFirst
      .mockResolvedValueOnce(policyRow())
      .mockResolvedValueOnce(null);
    const mismatch = await refusal(() =>
      new AidAwardsService(mismatchPrisma as never).decide(
        principal({ operationId: 'aid.decision.record', actorId: THIRD }),
        decisionDto({ outcome: 'decline', award: '1.00' }),
      ),
    );
    expectCode(mismatch, ErrorCode.FINANCE_STATE_INVALID);

    const budgetPrisma = prismaMock();
    budgetPrisma.aid_applications.findFirst.mockResolvedValue(applicationRow());
    budgetPrisma.aid_policies.findFirst
      .mockResolvedValueOnce(policyRow())
      .mockResolvedValueOnce(null);
    budgetPrisma.aid_decisions.aggregate.mockResolvedValue({
      _sum: { award_minor: 90000n },
    });
    withLockedRows(budgetPrisma, POLICY);
    const overBudget = await refusal(() =>
      new AidAwardsService(budgetPrisma as never).decide(
        principal({ operationId: 'aid.decision.record', actorId: THIRD }),
        decisionDto(),
      ),
    );
    expectCode(overBudget, ErrorCode.FINANCE_HEADROOM_EXCEEDED);
    expect(budgetPrisma.aid_decisions.create).not.toHaveBeenCalled();
  });

  it('an approved award credit is its own exact ledger fact and never edits an invoice balance', async () => {
    const prisma = prismaMock();
    prisma.aid_decisions.findFirst.mockResolvedValue(
      decisionRow({
        award_minor: 50000n,
        application: { student_id: STUDENT },
      }),
    );
    prisma.invoices.findFirst.mockResolvedValue({
      id: INVOICE,
      students: { organization_id: SCHOOL },
      total_amount: '1000.00',
      amount_paid: '0.00',
      student_id: STUDENT,
      currency: 'KES',
      status: 'issued',
    });
    prisma.aid_credits.aggregate.mockResolvedValue({
      _sum: { amount_minor: 45000n },
    });
    withLockedRows(prisma, DECISION);
    prisma.aid_credits.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) => ({
        id: 'aid-credit-1',
        ...data,
      }),
    );

    // A credit above the award's remaining headroom is refused, never clamped.
    const overAward = await refusal(() =>
      new AidAwardsService(prisma as never).applyCredit(
        principal({ operationId: 'aid.credit.apply' }),
        creditDto(),
      ),
    );
    expectCode(overAward, ErrorCode.FINANCE_HEADROOM_EXCEEDED);
    expect(prisma.aid_credits.create).not.toHaveBeenCalled();

    // The same award with no redeemed credit admits the credit.
    prisma.aid_credits.aggregate.mockResolvedValue({
      _sum: { amount_minor: 0n },
    });

    const succeeded = await new AidAwardsService(prisma as never).applyCredit(
      principal({ operationId: 'aid.credit.apply' }),
      creditDto(),
    );
    expect(succeeded).toMatchObject({ record: 'credit', state: 'applied' });
    expect(prisma.aid_credits.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      decision_id: DECISION,
      obligation_id: INVOICE,
      amount_minor: 10000n,
      currency: 'KES',
      applied_by: PREPARER,
    });
    // The award is an appended credit; no invoice balance or paid total moves.
    expect(prisma.invoices.updateMany).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'aid.credit.applied' }),
    });

    // A credit on a decision that carries no award is refused.
    const declinedPrisma = prismaMock();
    declinedPrisma.aid_decisions.findFirst.mockResolvedValue(
      decisionRow({
        outcome: 'decline',
        award_minor: 0n,
        application: { student_id: STUDENT },
      }),
    );
    withLockedRows(declinedPrisma, DECISION);
    const declined = await refusal(() =>
      new AidAwardsService(declinedPrisma as never).applyCredit(
        principal({ operationId: 'aid.credit.apply' }),
        creditDto(),
      ),
    );
    expectCode(declined, ErrorCode.FINANCE_STATE_INVALID);

    // A credit in another currency never converts into the award's currency.
    const currencyPrisma = prismaMock();
    currencyPrisma.aid_decisions.findFirst.mockResolvedValue(
      decisionRow({
        award_minor: 50000n,
        application: { student_id: STUDENT },
      }),
    );
    withLockedRows(currencyPrisma, DECISION);
    const wrongCurrency = await refusal(() =>
      new AidAwardsService(currencyPrisma as never).applyCredit(
        principal({ operationId: 'aid.credit.apply' }),
        creditDto({ currency: 'USD' }),
      ),
    );
    expectCode(wrongCurrency, ErrorCode.FINANCE_CURRENCY_MISMATCH);
  });

  it('an appeal preserves the original decision, admits only the applicant inside the window, and is decided by a separate reviewer', async () => {
    // Only the applicant may appeal.
    const strangerPrisma = prismaMock();
    strangerPrisma.aid_decisions.findFirst.mockResolvedValue(decisionRow());
    const stranger = await refusal(() =>
      new AidAppealsService(strangerPrisma as never).submit(
        principal({ operationId: 'aid.appeal.submit', actorId: APPROVER }),
        appealDto(),
        new Date('2026-11-10T00:00:00.000Z'),
      ),
    );
    expectCode(stranger, ErrorCode.FINANCE_SAME_ACTOR);
    expect(strangerPrisma.aid_appeals.create).not.toHaveBeenCalled();

    // The policy's appeal window closes the appeal.
    const latePrisma = prismaMock();
    latePrisma.aid_decisions.findFirst.mockResolvedValue(decisionRow());
    const late = await refusal(() =>
      new AidAppealsService(latePrisma as never).submit(
        principal({ operationId: 'aid.appeal.submit' }),
        appealDto(),
        new Date('2026-12-01T00:00:00.000Z'),
      ),
    );
    expectCode(late, ErrorCode.FINANCE_STATE_INVALID);

    // A valid appeal appends its own record and writes no decision row.
    const prisma = prismaMock();
    prisma.aid_decisions.findFirst.mockResolvedValue(decisionRow());
    prisma.aid_appeals.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) => ({
        id: APPEAL,
        ...data,
      }),
    );
    const submitted = await new AidAppealsService(prisma as never).submit(
      principal({ operationId: 'aid.appeal.submit' }),
      appealDto(),
      new Date('2026-11-10T00:00:00.000Z'),
    );
    expect(submitted).toMatchObject({ record: 'appeal', state: 'submitted' });
    expect(prisma.aid_appeals.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      decision_id: DECISION,
      submitted_by: PREPARER,
    });
    expect(prisma.aid_decisions.updateMany).not.toHaveBeenCalled();

    // The original decider cannot decide the appeal, nor can the appellant.
    const appealRow = {
      id: APPEAL,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      decision: decisionRow(),
      outcome: null,
      intent_id: INTENTS.appeal,
      request_digest: 'x',
    };
    const deciderPrisma = prismaMock();
    deciderPrisma.aid_appeals.findFirst.mockResolvedValue(appealRow);
    const selfDecided = await refusal(() =>
      new AidAppealsService(deciderPrisma as never).decide(
        principal({ operationId: 'aid.appeal.decide', actorId: APPROVER }),
        APPEAL,
        {
          intent_id: INTENTS.appealDecision,
          outcome: 'upheld',
          reason: 'Reviewed the original evidence and the policy again',
        },
      ),
    );
    expectCode(selfDecided, ErrorCode.AID_REVIEWER_CONFLICT);

    // A separate reviewer appends the appeal outcome; the original decision
    // row keeps its identity and is never updated or deleted.
    const closerPrisma = prismaMock();
    closerPrisma.aid_appeals.findFirst.mockResolvedValue(appealRow);
    closerPrisma.aid_appeal_decisions.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) => ({
        id: 'appeal-decision-1',
        appeal_id: APPEAL,
        ...data,
      }),
    );
    const decided = await new AidAppealsService(closerPrisma as never).decide(
      principal({ operationId: 'aid.appeal.decide', actorId: THIRD }),
      APPEAL,
      {
        intent_id: INTENTS.appealDecision,
        outcome: 'overturned',
        reason: 'The income evidence was assessed against the wrong term',
      },
    );
    expect(decided).toMatchObject({ record: 'appeal', state: 'overturned' });
    expect(
      closerPrisma.aid_appeal_decisions.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      appeal_id: APPEAL,
      outcome: 'overturned',
      decided_by: THIRD,
    });
    expect(closerPrisma.aid_decisions.updateMany).not.toHaveBeenCalled();
    expect(closerPrisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'aid.appeal.decided' }),
    });

    // One outcome per appeal: a second decision is refused.
    const twicePrisma = prismaMock();
    twicePrisma.aid_appeals.findFirst.mockResolvedValue({
      ...appealRow,
      outcome: { id: 'appeal-decision-1' },
    });
    const twice = await refusal(() =>
      new AidAppealsService(twicePrisma as never).decide(
        principal({ operationId: 'aid.appeal.decide', actorId: THIRD }),
        APPEAL,
        {
          intent_id: INTENTS.appealDecision,
          outcome: 'upheld',
          reason: 'A second outcome must never overwrite the first one',
        },
      ),
    );
    expectCode(twice, ErrorCode.FINANCE_STATE_INVALID);
  });

  const SPONSOR_REQ =
    'BP-AID-CREDIT-001 BP-AID-CREDIT-AC-001 BP-BLUEPRINT-0273-R01-AC-001 FR-016 US-18.7';
  const sponsor = (over: Record<string, string> = {}) =>
    principal({
      operationId: 'aid.credit.sponsor_read',
      actorId: SPONSOR,
      ...over,
    });
  const amounts = (page: { items: Array<{ amount: string }> }) =>
    page.items.map((item) => item.amount);

  it(`${SPONSOR_REQ} sponsor read: a sponsor with a live relationship reads only the funded credit minimum, with exact string amounts and no learner, payer, obligation or family value`, async () => {
    const world = sponsorWorld();
    const page = await world.service.list(sponsor(), query());
    expect(amounts(page)).toEqual(['40.00', '25.50', '10.00']);
    for (const item of page.items) {
      expect(Object.keys(item).sort()).toEqual(
        [...SPONSOR_CREDIT_FIELDS].sort(),
      );
      expect(item).toMatchObject({
        award_id: AWARD.sponsored,
        currency: 'USD',
        status: 'applied',
      });
      expect(typeof item.amount).toBe('string');
      expect(Date.parse(item.awarded_at)).not.toBeNaN();
      expect(Date.parse(item.applied_at)).not.toBeNaN();
    }
    expect(Object.keys(page).sort()).toEqual(
      ['completeness', 'items', 'next_cursor', 'pagination'].sort(),
    );
    const wire = JSON.stringify(page);
    for (const secret of [...world.SECRETS, L.sponsored, TENANT, SCHOOL]) {
      expect(wire).not.toContain(secret);
    }
  });

  it(`${SPONSOR_REQ} sponsor read: a credit of an unrelated learner, a sibling school, another tenant, a non-award decision or a non-sponsor relationship is never returned`, async () => {
    const world = sponsorWorld();
    const page = await world.service.list(sponsor(), query({ limit: 100 }));
    const awards = new Set(page.items.map((item) => item.award_id));
    expect([...awards]).toEqual([AWARD.sponsored]);
    // The same sponsor granted at the sibling school sees only that school's credit.
    const sibling = await world.service.list(
      sponsor({ organizationId: OTHER_SCHOOL }),
      query(),
    );
    expect(sibling.items.map((item) => item.award_id)).toEqual([
      AWARD.siblingSchool,
    ]);
    // A principal with no relationship anywhere reads nothing.
    const stranger = await world.service.list(
      sponsor({ actorId: OTHER_SPONSOR }),
      query(),
    );
    expect(stranger.items).toEqual([]);
  });

  it(`${SPONSOR_REQ} sponsor read: ending a relationship stops the read at the very next request`, async () => {
    const world = sponsorWorld();
    expect((await world.service.list(sponsor(), query())).items).toHaveLength(
      3,
    );
    const live = world.relationships.find((r) => r.learner_id === L.sponsored);
    live!.effective_to = new Date(Date.now() - 1000);
    expect((await world.service.list(sponsor(), query())).items).toEqual([]);
    live!.effective_to = null;
    live!.state = 'revoked';
    expect((await world.service.list(sponsor(), query())).items).toEqual([]);
  });

  it(`${SPONSOR_REQ} sponsor read: list counts reveal no unauthorised learner, and a named award the caller may not read is refused exactly like an unknown one`, async () => {
    const world = sponsorWorld();
    const none = await world.service.list(
      sponsor({ actorId: OTHER_SPONSOR }),
      query(),
    );
    // A sponsor of a learner with no credits and a sponsor of nobody see the same page.
    const empty = await world.service.list(
      sponsor(),
      query({ after: uuid(999) }),
    );
    expect(none).toEqual(empty);
    expect(none).toEqual({
      items: [],
      pagination: 'LIVE_KEYSET',
      next_cursor: null,
      completeness: 'COMPLETE',
    });
    expect(JSON.stringify(none)).not.toMatch(/total|count/i);

    const unknown = await refusal(() =>
      world.service.list(sponsor(), query({ award_id: uuid(998) })),
    );
    expectCode(unknown, ErrorCode.FINANCE_RESOURCE_NOT_FOUND);
    for (const award of [
      AWARD.unrelated,
      AWARD.siblingSchool,
      AWARD.ended,
      AWARD.disputed,
      AWARD.wrongPurpose,
      AWARD.otherTenant,
      AWARD.declined,
      AWARD.noCredits,
    ]) {
      const denied = await refusal(() =>
        world.service.list(sponsor(), query({ award_id: award })),
      );
      expectCode(denied, ErrorCode.FINANCE_RESOURCE_NOT_FOUND);
      expect((denied as DomainException).message).toBe(
        (unknown as DomainException).message,
      );
    }
    const own = await world.service.list(
      sponsor(),
      query({ award_id: AWARD.sponsored }),
    );
    expect(own.items).toHaveLength(3);
  });

  it(`${SPONSOR_REQ} sponsor read: pages are capped at 100, keyset-ordered and complete, and the DTO refuses an over-cap or unknown input`, async () => {
    const world = sponsorWorld();
    const seen: string[] = [];
    let after: string | undefined;
    let pages = 0;
    do {
      const page = await world.service.list(
        sponsor(),
        query({ limit: 2, after }),
      );
      seen.push(...page.items.map((item) => item.credit_id));
      after = page.next_cursor ?? undefined;
      pages += 1;
    } while (after && pages < 5);
    expect(pages).toBe(2);
    expect(seen).toHaveLength(3);
    expect(new Set(seen).size).toBe(3);
    expect([...seen].sort()).toEqual(seen);
    await world.service.list(sponsor(), query({ limit: 1000 }));
    await world.service.list(sponsor(), query());
    // Two limit-2 pages ask for 3 rows; an over-cap limit is clamped to 100 (+1 to detect more); the default is 25.
    expect(world.takes).toEqual([3, 3, 101, 26]);
    const check = (input: Record<string, unknown>) =>
      validate(
        plainToInstance(FinanceAdjustmentsSponsorCreditQueryDto, input),
        {
          whitelist: true,
          forbidNonWhitelisted: true,
        },
      ).then((errors) => errors.length);
    expect(await check({ limit: '100' })).toBe(0);
    expect(await check({ limit: '101' })).toBeGreaterThan(0);
    expect(await check({ after: 'x' })).toBeGreaterThan(0);
    for (const extra of [
      'student_id',
      'tenant_id',
      'organization_id',
      'sponsor_id',
    ]) {
      expect(await check({ [extra]: uuid(1) })).toBeGreaterThan(0);
    }
  });

  it(`${SPONSOR_REQ} sponsor read: a disclosure is audited with opaque identifiers, an empty page discloses and audits nothing, and the read writes nothing else`, async () => {
    const world = sponsorWorld();
    await world.service.list(sponsor({ actorId: OTHER_SPONSOR }), query());
    expect(world.audits).toEqual([]);
    const page = await world.service.list(sponsor(), query());
    expect(world.audits).toEqual(
      page.items.map((item) =>
        expect.objectContaining({
          action: 'aid.credit.sponsor_read',
          resource_type: 'aid_credit',
          resource_id: item.credit_id,
          tenant_id: TENANT,
          user_id: SPONSOR,
        }),
      ),
    );
    // One audit fact per disclosed credit, and no other table is written.
    expect(world.writes).toEqual(page.items.map(() => 'audit_logs'));
  });

  it(`${SPONSOR_REQ} sponsor read: a page of three credits audits all three, and a failed audit write fails the read with nothing disclosed`, async () => {
    const world = sponsorWorld({ twoSponsors: true });
    const page = await world.service.list(sponsor(), query());
    expect(page.items.length).toBeGreaterThanOrEqual(3);
    const disclosed = page.items.map((item) => item.credit_id).sort();
    expect(world.audits.map((a) => a.resource_id as string).sort()).toEqual(
      disclosed,
    );
    const down = sponsorWorld({ twoSponsors: true, failAudit: true });
    await expect(down.service.list(sponsor(), query())).rejects.toThrow(
      'audit down',
    );
  });

  it(`${SPONSOR_REQ} sponsor read: the operation is catalogued, dark and deny-by-default, answers the single disabled response and delegates its server principal`, async () => {
    const operation = findFinanceAdjustmentsOperation(
      'aid.credit.sponsor_read',
    );
    expect(operation).toMatchObject({
      row: 'BP-AID-CREDIT-001',
      method: 'GET',
      capability: 'aid.credit.sponsor.read',
      idempotency: 'NONE',
      release: 'DISABLED',
    });
    expect(isFinanceAdjustmentsOperationAdmitted(operation!, true)).toBe(false);
    expect(
      FINANCE_ADJUSTMENTS_LIST_A['aid.credit.sponsor_read'],
    ).toBeUndefined();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const guard = new FinanceAdjustmentsAdmissionGuard(
      new Reflector(),
      {} as never,
    );
    await expect(
      guard.canActivate({
        getHandler: () => AidSponsorCreditsController.prototype.list,
        switchToHttp: () => ({ getRequest: () => ({}) }),
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.RELEASE_OPERATION_DISABLED });
    const service = { list: jest.fn(() => 'page') };
    const controller = new AidSponsorCreditsController(service as never);
    const p = sponsor();
    expect(controller.list(p, query({ limit: 5 }))).toBe('page');
    expect(service.list).toHaveBeenCalledWith(p, query({ limit: 5 }));
  });
});
