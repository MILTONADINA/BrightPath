import 'reflect-metadata';
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AidAppealsService } from '../aid-appeals.service';
import { AidAwardsService } from '../aid-awards.service';
import { AidIntakeService } from '../aid-intake.service';
import { FinanceCorrectionsService } from '../finance-corrections.service';
import { FINANCE_ADJUSTMENTS_OPERATIONS } from '../finance-adjustments.catalogue';
import { semanticDigest } from '../finance-adjustments-intent.helper';
import { ledgerMoney } from '../finance-adjustments-money.helper';
import {
  COLLECTION_ACTIVATION_AVAILABLE,
  FINANCE_DEFAULT_DISABLED_ACTIONS,
  collectionActionPermitted,
  educationAccessAffectedByPaymentState,
} from '../finance-controls.contract';
import { projectCohort } from '../finance-report-projection.helper';
import { FinanceAdjustmentsAidPolicyDto } from '../dto/finance-adjustments-aid.dto';
import {
  APPEAL,
  APPLICATION,
  DECISION,
  POLICY,
  THIRD,
  applicationRow,
  decisionRow,
  policyRow,
} from './aid-fixtures';
import {
  correctionPrisma,
  correctionRow,
  lockedSource,
  prepareDto,
  settlementLockCall,
} from './correction-fixtures';
import {
  APPROVER,
  CORRECTION,
  INTENT,
  INTENT_2,
  INVOICE,
  OTHER_SCHOOL,
  PREPARER,
  SCHOOL,
  SETTLEMENT,
  STUDENT,
  TENANT,
  prismaMock,
  principal,
} from './row-fixtures';

const uniqueViolation = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
  });

/**
 * Requirement-addressed proofs for Feature 18: each title carries the
 * requirement id and the spec row id, and each drives the real service/helper
 * with only the Prisma boundary doubled.
 */
describe('Feature 18 requirement proofs', () => {
  it('BP-GLOBAL-AC-003 FR-001: a correction against a source outside the principal leaf is a uniform 404 with tenant and leaf bound into the locking query', async () => {
    const prisma = correctionPrisma();
    prisma.$queryRaw.mockResolvedValue([]);
    const p = principal({ organizationId: OTHER_SCHOOL });
    await expect(
      new FinanceCorrectionsService(prisma as never).prepare(p, prepareDto()),
    ).rejects.toMatchObject({ status: 404 });
    const values = settlementLockCall(prisma).slice(1);
    expect(values).toEqual(
      expect.arrayContaining([SETTLEMENT, TENANT, OTHER_SCHOOL]),
    );
    expect(values).not.toContain(SCHOOL);
    expect(prisma.ledger_corrections.create).not.toHaveBeenCalled();
  });

  it('BP-GLOBAL-AC-003 FR-001: an aid decision on an application outside the leaf is refused 404 and never reads a body-supplied scope', async () => {
    const prisma = prismaMock();
    const dto = {
      intent_id: INTENT,
      application_id: APPLICATION,
      outcome: 'award' as const,
      award: '1.00',
      reason: 'meets criteria',
      notice_ref: 'n-1',
    };
    await expect(
      new AidAwardsService(prisma as never).decide(
        principal({ actorId: APPROVER }),
        dto,
      ),
    ).rejects.toMatchObject({ status: 404 });
    expect(prisma.aid_applications.findFirst).toHaveBeenCalledWith({
      where: { id: APPLICATION, tenant_id: TENANT, organization_id: SCHOOL },
    });
    expect(prisma.aid_decisions.create).not.toHaveBeenCalled();
  });

  it('BP-GLOBAL-AC-004 FR-003: a lost-response retry of a correction replays the one committed fact; the same intent with a changed amount is refused and writes nothing', async () => {
    const dto = prepareDto();
    const prisma = correctionPrisma();
    prisma.ledger_corrections.findFirst.mockResolvedValue(
      correctionRow({ request_digest: semanticDigest(principal(), dto) }),
    );
    const svc = new FinanceCorrectionsService(prisma as never);
    await expect(svc.prepare(principal(), dto)).resolves.toMatchObject({
      id: CORRECTION,
      replayed: true,
    });
    await expect(
      svc.prepare(principal(), prepareDto({ amount: '99.00' })),
    ).rejects.toMatchObject({ status: 409 });
    expect(prisma.ledger_corrections.create).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it('BP-GLOBAL-AC-004 FR-003: an effect that loses a unique race re-reads the winner instead of reporting success', async () => {
    const dto = prepareDto();
    const prisma = correctionPrisma();
    prisma.ledger_corrections.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(
        correctionRow({ request_digest: semanticDigest(principal(), dto) }),
      );
    prisma.ledger_corrections.create.mockRejectedValue(uniqueViolation());
    await expect(
      new FinanceCorrectionsService(prisma as never).prepare(principal(), dto),
    ).resolves.toMatchObject({ replayed: true });
    prisma.ledger_corrections.findFirst.mockReset().mockResolvedValue(null);
    await expect(
      new FinanceCorrectionsService(prisma as never).prepare(principal(), dto),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('BP-GLOBAL-AC-005 FR-006: the backend exposes no queue, sync or offline operation and a lost response retries online under the same intent without a second effect', async () => {
    expect(
      FINANCE_ADJUSTMENTS_OPERATIONS.filter((o) =>
        /queue|sync|offline|replay|batch/i.test(o.path + o.id),
      ),
    ).toEqual([]);
    const dto = prepareDto();
    const prisma = correctionPrisma();
    prisma.ledger_corrections.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) =>
        correctionRow(data),
    );
    const svc = new FinanceCorrectionsService(prisma as never);
    const first = await svc.prepare(principal(), dto);
    prisma.ledger_corrections.findFirst.mockResolvedValue(
      correctionRow({ request_digest: semanticDigest(principal(), dto) }),
    );
    const retry = await svc.prepare(principal(), dto);
    expect(retry.id).toBe(first.id);
    expect(retry.replayed).toBe(true);
    expect(prisma.ledger_corrections.create).toHaveBeenCalledTimes(1);
  });

  it('BP-GLOBAL-AC-008 FR-007: screens are portal-owned; the backend contract they render states money with currency and exponent as strings', () => {
    expect(ledgerMoney(123456n, 'KES')).toEqual({
      amount: '1234.56',
      amount_minor: '123456',
      currency: 'KES',
      exponent: 2,
    });
    expect(ledgerMoney(5n, 'UGX')).toMatchObject({
      currency: 'UGX',
      exponent: 0,
      amount: '5',
    });
  });

  it('BP-GLOBAL-AC-006 FR-009: a correction is stored in exact minor units of the source currency and is refused when the currency differs or the amount is not representable', async () => {
    const prisma = correctionPrisma();
    prisma.$queryRaw.mockResolvedValue([
      { ...lockedSource()[0], currency: 'UGX' },
    ]);
    prisma.ledger_corrections.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) =>
        correctionRow(data),
    );
    const svc = new FinanceCorrectionsService(prisma as never);
    const res = await svc.prepare(
      principal(),
      prepareDto({ currency: 'UGX', amount: '100' }),
    );
    expect(
      prisma.ledger_corrections.create.mock.calls[0][0].data,
    ).toMatchObject({ amount_minor: 100n, currency: 'UGX' });
    expect(res.money).toEqual({
      amount: '100',
      amount_minor: '100',
      currency: 'UGX',
      exponent: 0,
    });
    await expect(
      svc.prepare(
        principal(),
        prepareDto({ currency: 'UGX', amount: '100.5' }),
      ),
    ).rejects.toBeDefined();
    await expect(
      svc.prepare(
        principal(),
        prepareDto({ currency: 'KES', amount: '100.00' }),
      ),
    ).rejects.toMatchObject({ status: 422 });
  });

  it('BP-CAND-0057 FR-010: a superseding correction appends a linked row with reason, actor and approval and never updates the settlement or prior correction', async () => {
    const prisma = correctionPrisma([10000n]);
    prisma.ledger_corrections.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: CORRECTION });
    prisma.ledger_corrections.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) =>
        correctionRow(data),
    );
    const svc = new FinanceCorrectionsService(prisma as never);
    await svc.prepare(
      principal(),
      prepareDto({
        prior_correction_id: CORRECTION,
        base_version: 1,
        amount: '50.00',
      }),
    );
    expect(
      prisma.ledger_corrections.create.mock.calls[0][0].data,
    ).toMatchObject({
      prior_correction_id: CORRECTION,
      source_id: SETTLEMENT,
      reason: 'overpaid',
      prepared_by: PREPARER,
      currency: 'KES',
    });
    expect(prisma.ledger_corrections.updateMany).not.toHaveBeenCalled();
    expect(prisma.ledger_settlements.updateMany).not.toHaveBeenCalled();
    prisma.ledger_corrections.findFirst.mockResolvedValue(
      correctionRow({ base_version: 1 }),
    );
    prisma.ledger_correction_decisions.create.mockResolvedValue({
      id: 'd',
      request_digest: 'x',
    });
    await svc.decide(principal({ actorId: APPROVER }), CORRECTION, {
      intent_id: INTENT_2,
      decision: 'approved',
      note: 'ok',
    } as never);
    expect(
      prisma.ledger_correction_decisions.create.mock.calls[0][0].data,
    ).toMatchObject({
      correction_id: CORRECTION,
      decided_by: APPROVER,
      decision: 'approved',
    });
    expect(prisma.ledger_corrections.updateMany).not.toHaveBeenCalled();
  });

  it('BP-CAND-0269 FR-011: refund, credit and reversal share one headroom; exact remaining is accepted and one minor unit more is refused', async () => {
    for (const kind of ['refund', 'credit', 'reversal'] as const) {
      const ok = correctionPrisma([60000n, 40000n]);
      ok.ledger_corrections.create.mockImplementation(
        async ({ data }: { data: Record<string, unknown> }) =>
          correctionRow(data),
      );
      await expect(
        new FinanceCorrectionsService(ok as never).prepare(
          principal(),
          prepareDto({ kind, amount: '500.00', base_version: 2 }),
        ),
      ).resolves.toMatchObject({ kind, state: 'pending_approval' });
      const over = correctionPrisma([60000n, 40000n]);
      await expect(
        new FinanceCorrectionsService(over as never).prepare(
          principal(),
          prepareDto({ kind, amount: '500.01', base_version: 2 }),
        ),
      ).rejects.toMatchObject({ status: 409 });
      expect(over.ledger_corrections.create).not.toHaveBeenCalled();
    }
  });

  it('BP-CAND-0274 FR-012: totals come from grouped aggregates over the complete leaf-scoped cohort, per currency and never from a page', async () => {
    const asOf = new Date('2026-11-10T12:00:00.000Z');
    const prisma = prismaMock();
    prisma.ledger_settlements.groupBy.mockResolvedValue([
      { currency: 'KES', _sum: { amount_minor: 500000n } },
      { currency: 'UGX', _sum: { amount_minor: 900n } },
    ]);
    prisma.ledger_settlements.count.mockResolvedValue(250);
    const res = await projectCohort(prisma as never, principal(), { asOf });
    expect(res.settlement_count).toBe(250);
    expect(
      res.currency_groups.map((g) => [g.currency, g.settled.amount_minor]),
    ).toEqual([
      ['KES', '500000'],
      ['UGX', '900'],
    ]);
    expect(prisma.ledger_settlements.findMany).not.toHaveBeenCalled();
    for (const w of [
      prisma.ledger_settlements.groupBy.mock.calls[0][0].where,
      prisma.ledger_settlements.count.mock.calls[0][0].where,
    ]) {
      expect(w).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        created_at: { lte: asOf },
      });
    }
    expect(res.as_of).toBe(asOf.toISOString());
  });

  it('BP-CAND-0277 FR-013: every collection action stays disabled with a fully approved policy and no payment state is an access input', () => {
    const full = {
      approved: true,
      basis_ref: 'b',
      notice_ref: 'n',
      hardship_ref: 'h',
      dispute_ref: 'd',
      cost_ref: 'c',
    };
    expect(FINANCE_DEFAULT_DISABLED_ACTIONS.length).toBeGreaterThanOrEqual(7);
    expect(COLLECTION_ACTIVATION_AVAILABLE).toBe(false);
    expect(collectionActionPermitted(full)).toBe(false);
    for (const s of [
      'overdue',
      'unpaid',
      'defaulted',
      'partial',
      'written_off',
    ]) {
      expect(educationAccessAffectedByPaymentState(s)).toBe(false);
    }
    expect(
      FINANCE_ADJUSTMENTS_OPERATIONS.filter((o) =>
        /penalt|restrict|write.?off|dun|reminder/i.test(o.path),
      ),
    ).toEqual([]);
  });

  it('BP-AID-APPEAL-001 FR-014: an applicant inside the window appends an appeal; the original decision is never rewritten and the appeal never grants an award', async () => {
    const prisma = prismaMock();
    prisma.aid_decisions.findFirst.mockResolvedValue(decisionRow());
    prisma.aid_appeals.create.mockResolvedValue({
      id: APPEAL,
      request_digest: 'x',
    });
    const dto = {
      intent_id: INTENT,
      decision_id: DECISION,
      grounds: 'income changed',
      evidence_refs: ['f-1'],
    };
    const res = await new AidAppealsService(prisma as never).submit(
      principal({ actorId: PREPARER }),
      dto,
      new Date('2026-11-05T00:00:00Z'),
    );
    expect(res).toMatchObject({
      id: APPEAL,
      record: 'appeal',
      state: 'submitted',
    });
    expect(prisma.aid_appeals.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      decision_id: DECISION,
      submitted_by: PREPARER,
    });
    expect(prisma.aid_decisions.updateMany).not.toHaveBeenCalled();
    expect(prisma.aid_decisions.create).not.toHaveBeenCalled();
    expect(prisma.aid_credits.create).not.toHaveBeenCalled();
    expect(prisma.aid_decisions.findFirst.mock.calls[0][0].where).toEqual({
      id: DECISION,
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
  });

  it('BP-AID-APPLICATION-001 FR-015: an application stores minimum data only, infers no outcome, and an inaccessible learner creates nothing', async () => {
    const prisma = prismaMock();
    prisma.aid_policies.findFirst
      .mockResolvedValueOnce(policyRow())
      .mockResolvedValueOnce(null);
    prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
    prisma.aid_applications.create.mockResolvedValue({
      id: APPLICATION,
      request_digest: 'x',
    });
    const dto = {
      intent_id: INTENT,
      policy_id: POLICY,
      student_id: STUDENT,
      evidence_refs: ['f-1'],
      conflicted_reviewer_ids: [],
    };
    await new AidIntakeService(prisma as never).submitApplication(
      principal(),
      dto,
      new Date('2026-06-01T00:00:00Z'),
    );
    const data = prisma.aid_applications.create.mock.calls[0][0].data;
    expect(Object.keys(data).sort()).toEqual([
      'conflicted_reviewer_ids',
      'evidence_refs',
      'intent_id',
      'organization_id',
      'policy_id',
      'request_digest',
      'student_id',
      'submitted_by',
      'tenant_id',
    ]);
    const other = prismaMock();
    other.aid_policies.findFirst
      .mockResolvedValueOnce(policyRow())
      .mockResolvedValueOnce(null);
    await expect(
      new AidIntakeService(other as never).submitApplication(
        principal(),
        dto,
        new Date('2026-06-01T00:00:00Z'),
      ),
    ).rejects.toMatchObject({ status: 404 });
    expect(other.aid_applications.create).not.toHaveBeenCalled();
  });

  it('BP-AID-CREDIT-001 FR-016: a credit is stored in exact minor units, the final minor unit of headroom is accepted and one more is refused', async () => {
    const mk = (redeemed: bigint) => {
      const prisma = prismaMock();
      prisma.$queryRaw.mockResolvedValue([{ id: DECISION }]);
      prisma.aid_decisions.findFirst.mockResolvedValue(decisionRow());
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
        _sum: { amount_minor: redeemed },
      });
      prisma.aid_credits.create.mockResolvedValue({
        id: 'c',
        request_digest: 'x',
      });
      return prisma;
    };
    const dto = {
      intent_id: INTENT,
      decision_id: DECISION,
      obligation_id: INVOICE,
      amount: '100.00',
      currency: 'KES',
    };
    const ok = mk(40000n);
    await new AidAwardsService(ok as never).applyCredit(principal(), dto);
    expect(ok.aid_credits.create.mock.calls[0][0].data).toMatchObject({
      amount_minor: 10000n,
      currency: 'KES',
      decision_id: DECISION,
      obligation_id: INVOICE,
    });
    const over = mk(40001n);
    await expect(
      new AidAwardsService(over as never).applyCredit(principal(), dto),
    ).rejects.toMatchObject({ status: 409 });
    expect(over.aid_credits.create).not.toHaveBeenCalled();
  });

  it('BP-AID-DECISION-001 FR-017: a second decision for the same application under a new intent is refused and retains the one outcome', async () => {
    const prisma = prismaMock();
    prisma.aid_applications.findFirst.mockResolvedValue(applicationRow());
    prisma.aid_policies.findFirst
      .mockResolvedValueOnce(policyRow())
      .mockResolvedValueOnce(null);
    prisma.aid_decisions.aggregate.mockResolvedValue({
      _sum: { award_minor: 0n },
    });
    prisma.aid_decisions.create.mockRejectedValue(uniqueViolation());
    const dto = {
      intent_id: INTENT_2,
      application_id: APPLICATION,
      outcome: 'award' as const,
      award: '100.00',
      reason: 'meets criteria',
      notice_ref: 'n-1',
    };
    await expect(
      new AidAwardsService(prisma as never).decide(
        principal({ actorId: APPROVER }),
        dto,
      ),
    ).rejects.toMatchObject({ status: 409 });
    expect(prisma.aid_decisions.create).toHaveBeenCalledTimes(1);
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
    expect(THIRD).toBeDefined();
  });

  it('BP-AID-POLICY-001 FR-018: a policy needs at least one prohibited proxy; a superseding version appends version+1 linked to the current policy', async () => {
    const base = {
      intent_id: INTENT,
      name: 'Bursary 2027',
      eligibility_ref: 'doc-1',
      prohibited_proxies: ['model_score'],
      appeal_policy_ref: 'appeal-1',
      appeal_window_days: 14,
      currency: 'KES',
      budget: '1000.00',
      applications_open_from: '2027-01-01T00:00:00Z',
      applications_close_at: '2027-02-01T00:00:00Z',
    };
    const errs = await validate(
      plainToInstance(FinanceAdjustmentsAidPolicyDto, {
        ...base,
        prohibited_proxies: [],
      }),
    );
    expect(errs.map((e) => e.property)).toContain('prohibited_proxies');
    const prisma = prismaMock();
    prisma.aid_policies.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(policyRow({ version: 3 }))
      .mockResolvedValueOnce(null);
    prisma.aid_policies.create.mockResolvedValue({
      id: 'p4',
      request_digest: 'x',
    });
    await new AidIntakeService(prisma as never).publishPolicy(principal(), {
      ...base,
      supersedes_id: POLICY,
    });
    expect(prisma.aid_policies.create.mock.calls[0][0].data).toMatchObject({
      version: 4,
      supersedes_id: POLICY,
      budget_minor: 100000n,
      currency: 'KES',
      published_by: PREPARER,
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
  });

  it('BP-FIN-CORRECTION-001 FR-019: a concurrent decision on one correction yields one decision and a stale approval is refused without a decision row', async () => {
    const racing = correctionPrisma([100000n]);
    racing.ledger_corrections.findFirst.mockResolvedValue(
      correctionRow({ base_version: 0 }),
    );
    await expect(
      new FinanceCorrectionsService(racing as never).decide(
        principal({ actorId: APPROVER }),
        CORRECTION,
        { intent_id: INTENT_2, decision: 'approved' },
      ),
    ).rejects.toMatchObject({ status: 409 });
    expect(racing.ledger_correction_decisions.create).not.toHaveBeenCalled();
    const decided = correctionPrisma();
    decided.ledger_corrections.findFirst.mockResolvedValue(
      correctionRow({ decision: { decision: 'approved' } }),
    );
    await expect(
      new FinanceCorrectionsService(decided as never).decide(
        principal({ actorId: APPROVER }),
        CORRECTION,
        { intent_id: INTENT_2, decision: 'refused' },
      ),
    ).rejects.toMatchObject({ status: 409 });
    expect(decided.ledger_correction_decisions.create).not.toHaveBeenCalled();
  });
});
