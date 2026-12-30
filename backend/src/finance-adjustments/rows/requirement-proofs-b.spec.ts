import 'reflect-metadata';
import { Controller, Delete, Patch, Post } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { FinanceAdjustmentsAdmissionGuard } from '../finance-adjustments-admission.guard';
import {
  FINANCE_ADJUSTMENTS_OPERATIONS,
  isFinanceAdjustmentsOperationAdmitted,
} from '../finance-adjustments.catalogue';
import {
  semanticDigest,
  writeFinanceAdjustmentsAudit,
} from '../finance-adjustments-intent.helper';
import { FinanceAdjustmentsGenerateExportDto } from '../dto/finance-adjustments-report.dto';
import { SETTLEMENT_NAMESPACE } from '../dto/finance-adjustments-settlement.dto';
import { FinanceAdjustmentsPrepareCollectionPolicyDto } from '../dto/finance-adjustments-policy.dto';
import {
  ACCOUNTING_EXPORT_CONTRACTS,
  accountingExportAdmissible,
  collectionActionPermitted,
  educationAccessAffectedByPaymentState,
} from '../finance-controls.contract';
import { assertWithinApprovalPolicy } from '../finance-approval-policy-gate.helper';
import {
  FINANCE_ACCEPTANCE_MATRIX,
  matrixComplete,
} from '../finance-acceptance-matrix';
import {
  FinanceExportsService,
  FINANCE_EXPORT_DISCLOSURE,
  FINANCE_EXPORT_MAX_ROWS,
  exportState,
} from '../finance-exports.service';
import { FinanceCorrectionsService } from '../finance-corrections.service';
import { FinancePlanAgreementsService } from '../finance-plan-agreements.service';
import { FinancePoliciesService } from '../finance-policies.service';
import { FinanceReportsService, resolveAsOf } from '../finance-reports.service';
import { FinanceSettlementsService } from '../finance-settlements.service';
import { derivePlanState, transition } from '../finance-plan-state.helper';
import {
  LEGACY_FINANCE_WRITERS,
  findLegacyFinanceWriter,
  legacyFinanceWritersDisposed,
} from '../finance-legacy-writers.inventory';
import { LegacyFinanceWriterGuard } from '../legacy/legacy-finance-writer.guard';
import { LegacyFinanceWriterRoute } from '../legacy/legacy-finance-writer.decorator';
import { AidAppealsService } from '../aid-appeals.service';
import { AidAwardsService } from '../aid-awards.service';
import { AidIntakeService } from '../aid-intake.service';
import { assertReviewerNotConflicted } from '../aid-reviewer-conflict.helper';
import {
  APPLICATION,
  CONFLICTED,
  DECISION,
  POLICY,
  THIRD,
  applicationRow,
  decisionRow,
  policyRow,
} from './aid-fixtures';
import {
  approvedAggregate,
  correctionPrisma,
  correctionRow,
  prepareDto,
} from './correction-fixtures';
import {
  APPROVER,
  CORRECTION,
  INTENT,
  INTENT_2,
  INVOICE,
  PAYER,
  PREPARER,
  SCHOOL,
  STUDENT,
  TENANT,
  prismaMock,
  principal,
  settlementDto,
  settlementRow,
} from './row-fixtures';

const uniqueViolation = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
  });
const PLAN = 'f0f0f0f0-f0f0-4f0f-8f0f-f0f0f0f0f0f0';

function settlementPrisma() {
  const prisma = prismaMock();
  prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
  prisma.student_guardians.findFirst.mockResolvedValue({ id: 'g' });
  prisma.ledger_settlements.create.mockResolvedValue(settlementRow());
  return prisma;
}

function guardContext(): ExecutionContext {
  return {
    getHandler: () => undefined,
    switchToHttp: () => ({
      getRequest: () => ({ user: { sub: 'u', tenant_id: TENANT } }),
    }),
  } as unknown as ExecutionContext;
}

@Controller('finance')
class LegacyProbeController {
  @Post('payments/mtn/initiate')
  @LegacyFinanceWriterRoute()
  mtn() {}

  @Patch('payments/:id')
  @LegacyFinanceWriterRoute()
  update() {}

  @Delete('refunds/:id')
  @LegacyFinanceWriterRoute()
  remove() {}

  @Post('payments/not-on-inventory')
  @LegacyFinanceWriterRoute()
  stray() {}
}

function routeContext(handler: object): ExecutionContext {
  return {
    getClass: () => LegacyProbeController,
    getHandler: () => handler,
    switchToHttp: () => ({ getRequest: () => ({}) }),
  } as unknown as ExecutionContext;
}

function disabledCode(run: () => unknown): string | undefined {
  try {
    run();
  } catch (e) {
    expect(e).toBeInstanceOf(DomainException);
    expect((e as DomainException).getStatus()).toBe(404);
    return (e as DomainException).code;
  }
  return undefined;
}

describe('Feature 18 requirement proofs (financial rows)', () => {
  it('BP-AUDIT-WRITE-001 FR-004: the audit fact is written inside the effect transaction, and a failed audit write rolls the effect back; it carries opaque ids only', async () => {
    // Distinct handles: the root client and the transaction client are
    // different objects, so a write on the wrong one is observable.
    const split = () => {
      const root = prismaMock();
      const tx = settlementPrisma();
      root.$transaction = jest.fn((fn: (t: typeof tx) => unknown) => fn(tx));
      return { root, tx };
    };
    const { root, tx } = split();
    await new FinanceSettlementsService(root as never).record(
      principal(),
      settlementDto(),
    );
    expect(root.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.ledger_settlements.create).toHaveBeenCalledTimes(1);
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(root.ledger_settlements.create).not.toHaveBeenCalled();
    expect(root.audit_logs.create).not.toHaveBeenCalled();

    // The audit write rejects on the transaction handle, so the whole
    // transaction callback rejects (Postgres rolls the effect back).
    const failing = split();
    failing.tx.audit_logs.create.mockRejectedValue(new Error('audit down'));
    await expect(
      new FinanceSettlementsService(failing.root as never).record(
        principal(),
        settlementDto(),
      ),
    ).rejects.toThrow('audit down');
    expect(failing.root.audit_logs.create).not.toHaveBeenCalled();

    const audited = prismaMock();
    await writeFinanceAdjustmentsAudit(
      audited as never,
      principal(),
      'finance.settlement.recorded',
      'ledger_settlement',
      'r1',
      INTENT,
    );
    const changes = audited.audit_logs.create.mock.calls[0][0].data.changes;
    expect(Object.keys(changes).sort()).toEqual([
      'intent_id',
      'operation_id',
      'organization_id',
    ]);
    expect(
      JSON.stringify(audited.audit_logs.create.mock.calls[0][0].data),
    ).not.toMatch(/1500|RCPT-1|till-1|amount|payer/);
  });

  it('BP-RELEASE-AC-001 FR-005: every finance-adjustments operation is DISABLED at the server, never admitted even with legacy writers disposed, and denied before any domain read', async () => {
    expect(FINANCE_ADJUSTMENTS_OPERATIONS.length).toBeGreaterThan(0);
    for (const op of FINANCE_ADJUSTMENTS_OPERATIONS) {
      expect(op.release).toBe('DISABLED');
      expect(isFinanceAdjustmentsOperationAdmitted(op, true)).toBe(false);
      expect(isFinanceAdjustmentsOperationAdmitted(op, false)).toBe(false);
    }
    const prisma = prismaMock();
    const bound = {
      get: jest.fn().mockReturnValue('finance.correction.prepare'),
    } as unknown as Reflector;
    await expect(
      new FinanceAdjustmentsAdmissionGuard(bound, prisma as never).canActivate(
        guardContext(),
      ),
    ).rejects.toMatchObject({
      status: 404,
      response: expect.objectContaining({ code: 'RELEASE.OPERATION.DISABLED' }),
    });
    const unbound = {
      get: jest.fn().mockReturnValue(undefined),
    } as unknown as Reflector;
    await expect(
      new FinanceAdjustmentsAdmissionGuard(
        unbound,
        prisma as never,
      ).canActivate(guardContext()),
    ).rejects.toMatchObject({ status: 404 });
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });

  it('BP-FIN-EXPORT-001 FR-020: an export is a disclosed snapshot of the leaf-scoped cohort, revoked or expired exports are a uniform 404, and an over-limit cohort is refused rather than truncated', async () => {
    const now = new Date('2026-11-10T12:00:00Z');
    const ten = new Date('2026-11-10T12:10:00Z');
    expect(
      exportState({ revoked_at: null, download_expires_at: ten }, now),
    ).toBe('ready');
    expect(
      exportState(
        {
          revoked_at: null,
          download_expires_at: new Date('2026-11-10T11:59:00Z'),
        },
        now,
      ),
    ).toBe('expired');
    expect(
      exportState({ revoked_at: now, download_expires_at: ten }, now),
    ).toBe('revoked');

    const prisma = prismaMock();
    prisma.ledger_settlements.findMany.mockResolvedValue([settlementRow()]);
    prisma.ledger_settlements.count.mockResolvedValue(1);
    prisma.finance_exports.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) => ({
        id: 'e',
        ...data,
        revoked_at: null,
      }),
    );
    const body = {
      intent_id: INTENT,
      kind: 'settlements' as const,
      as_of: '2026-11-01T00:00:00Z',
      purpose: 'term audit',
      irreversible_disclosure_acknowledged: true,
    };
    const res = await new FinanceExportsService(prisma as never).generate(
      principal(),
      body,
    );
    expect(res.disclosure).toBe(FINANCE_EXPORT_DISCLOSURE);
    expect(res.row_count).toBe(1);
    expect(
      prisma.ledger_settlements.count.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });

    const revoked = prismaMock();
    revoked.finance_exports.findFirst.mockResolvedValue({
      id: 'abababab-abab-4bab-8bab-abababababab',
      revoked_at: new Date(),
      download_expires_at: new Date(Date.now() + 60_000),
    });
    await expect(
      new FinanceExportsService(revoked as never).retrieve(
        principal(),
        'abababab-abab-4bab-8bab-abababababab',
      ),
    ).rejects.toMatchObject({ status: 404 });

    const big = prismaMock();
    big.ledger_settlements.count.mockResolvedValue(FINANCE_EXPORT_MAX_ROWS + 1);
    await expect(
      new FinanceExportsService(big as never).generate(principal(), body),
    ).rejects.toMatchObject({
      status: 422,
    });
    expect(big.finance_exports.create).not.toHaveBeenCalled();
  });

  it('BP-FIN-MANUAL-SETTLEMENT-001 FR-021: manual settlement needs a kind-owned namespace, a related payer and matching currency before any write, and exposes no provider state', async () => {
    expect(SETTLEMENT_NAMESPACE.cash).not.toBe(SETTLEMENT_NAMESPACE.bank);
    const wrongNs = settlementPrisma();
    await expect(
      new FinanceSettlementsService(wrongNs as never).record(
        principal(),
        settlementDto({ reference_namespace: 'bank_reference' }),
      ),
    ).rejects.toMatchObject({ status: 422 });
    expect(wrongNs.ledger_settlements.create).not.toHaveBeenCalled();

    const prisma = settlementPrisma();
    prisma.student_guardians.findFirst.mockResolvedValue(null);
    const svc = new FinanceSettlementsService(prisma as never);
    await expect(
      svc.record(principal(), settlementDto()),
    ).rejects.toMatchObject({ status: 422 });
    prisma.student_guardians.findFirst.mockResolvedValue({ id: 'g' });
    prisma.invoices.findFirst.mockResolvedValue({
      student_id: STUDENT,
      currency: 'UGX',
      status: 'issued',
    });
    await expect(
      svc.record(
        principal(),
        settlementDto({ proposed_obligation_id: INVOICE }),
      ),
    ).rejects.toMatchObject({ status: 422 });
    expect(prisma.ledger_settlements.create).not.toHaveBeenCalled();

    const ok = await new FinanceSettlementsService(
      settlementPrisma() as never,
    ).record(principal(), settlementDto());
    expect(ok.unallocated).toEqual(ok.money);
    expect(Object.keys(ok).some((k) => /provider|gateway|status/.test(k))).toBe(
      false,
    );
  });

  it('BP-FIN-VIEW-001 FR-022: report totals are complete per currency independent of paging, run in one repeatable-read snapshot, and untracked states are never zero', async () => {
    const prisma = prismaMock();
    prisma.ledger_settlements.groupBy.mockResolvedValue([
      { currency: 'KES', _sum: { amount_minor: 900000n } },
      { currency: 'UGX', _sum: { amount_minor: 5000n } },
    ]);
    prisma.ledger_settlements.count.mockResolvedValue(30);
    prisma.ledger_settlements.findMany.mockResolvedValue([
      settlementRow(),
      settlementRow({ id: 'z' }),
    ]);
    const res = await new FinanceReportsService(prisma as never).view(
      principal(),
      'settlements',
      {
        as_of: '2026-11-01T00:00:00Z',
        limit: 1,
      },
    );
    expect(res.rows).toHaveLength(1);
    expect(res.next_cursor).not.toBeNull();
    expect(res.settlement_count).toBe(30);
    expect(res.currency_groups.map((g) => g.currency)).toEqual(['KES', 'UGX']);
    expect(res.currency_groups[0].settled.amount).toBe('9000.00');
    expect(res.untracked_states).toEqual(['disputed', 'indeterminate']);
    expect(res.currency_groups[0].disputed).toBeNull();
    expect(prisma.$transaction.mock.calls[0][1]).toEqual({
      isolationLevel: 'RepeatableRead',
    });
    expect(
      prisma.ledger_settlements.groupBy.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
    expect(() => resolveAsOf(undefined, 'abc')).toThrow();
  });

  it('BP-FINANCE-ACCOUNTING-EXPORT-001 FR-023: no accounting or tax export operation exists and only an approved, complete jurisdiction contract could admit one', () => {
    expect(ACCOUNTING_EXPORT_CONTRACTS).toHaveLength(0);
    expect(accountingExportAdmissible()).toBe(false);
    expect(
      FINANCE_ADJUSTMENTS_OPERATIONS.some((o) => /accounting|tax/.test(o.id)),
    ).toBe(false);
    const c = {
      jurisdiction: 'XX',
      version: '1',
      debit_credit_mapping_ref: 'm',
      target_acknowledgement_ref: 'a',
      approved: false,
    };
    expect(accountingExportAdmissible([c])).toBe(false);
    expect(
      accountingExportAdmissible([
        { ...c, approved: true, target_acknowledgement_ref: '' },
      ]),
    ).toBe(false);
    expect(
      accountingExportAdmissible([
        { ...c, approved: true, debit_credit_mapping_ref: '' },
      ]),
    ).toBe(false);
    expect(accountingExportAdmissible([{ ...c, approved: true }])).toBe(true);
  });

  it('BP-FINANCE-APPROVAL-POLICY-001 FR-024: thresholds come only from an approved policy in the correction currency, and split requests aggregate against the limit', async () => {
    const correction = {
      id: CORRECTION,
      student_id: STUDENT,
      currency: 'KES',
      amount_minor: 30000n,
    };
    const prisma = prismaMock();
    await assertWithinApprovalPolicy(prisma as never, principal(), correction);
    expect(
      prisma.finance_approval_policies.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      currency: 'KES',
      approval: { isNot: null },
    });
    prisma.finance_approval_policies.findFirst.mockResolvedValue({
      single_approver_limit_minor: 50000n,
      aggregation_window_days: 30,
    });
    prisma.ledger_corrections.aggregate.mockResolvedValue(
      approvedAggregate([25000n]),
    );
    await expect(
      assertWithinApprovalPolicy(prisma as never, principal(), correction),
    ).rejects.toMatchObject({
      status: 403,
    });
    prisma.ledger_corrections.aggregate.mockResolvedValue(
      approvedAggregate([20000n]),
    );
    await expect(
      assertWithinApprovalPolicy(prisma as never, principal(), correction),
    ).resolves.toBeUndefined();
  });

  it('BP-FINANCE-DEBT-ACTION-001 FR-025: each debt action needs basis, notice, hardship, dispute and cost refs, a prepared policy is only a draft, and payment state never affects access', async () => {
    const dto = {
      intent_id: INTENT,
      action_kind: 'reminder' as const,
      basis_ref: 'basis-1',
      notice_ref: 'notice-1',
      hardship_ref: 'hardship-1',
      dispute_ref: 'dispute-1',
      cost_ref: 'cost-1',
    };
    for (const field of [
      'basis_ref',
      'notice_ref',
      'hardship_ref',
      'dispute_ref',
      'cost_ref',
    ]) {
      const body: Record<string, unknown> = { ...dto };
      delete body[field];
      const errs = await validate(
        plainToInstance(FinanceAdjustmentsPrepareCollectionPolicyDto, body),
      );
      expect(errs.map((e) => e.property)).toContain(field);
    }
    const prisma = prismaMock();
    prisma.finance_collection_policies.create.mockResolvedValue({
      id: 'p',
      action_kind: 'reminder',
      version: 1,
      request_digest: 'x',
    });
    const res = await new FinancePoliciesService(
      prisma as never,
    ).prepareCollection(principal(), dto);
    expect(res.state).toBe('draft');
    expect(collectionActionPermitted(undefined)).toBe(false);
    expect(collectionActionPermitted({ approved: true, ...dto })).toBe(false);
    for (const state of ['late', 'unpaid', 'review', 'defaulted']) {
      expect(educationAccessAffectedByPaymentState(state)).toBe(false);
    }
  });

  it('BP-FINANCE-PAYMENT-PLAN-001 FR-026: silence never accepts, a missed installment opens review, renegotiation supersedes, and staff cannot accept for the payer', async () => {
    expect(derivePlanState(['proposed'])).toBe('proposed');
    expect(
      derivePlanState(['proposed', 'accepted', 'missed_installment']),
    ).toBe('review');
    expect(derivePlanState(['proposed', 'accepted', 'renegotiated'])).toBe(
      'superseded',
    );
    expect(() => transition('proposed', 'missed_installment')).toThrow();
    expect(() => transition('superseded', 'accepted')).toThrow();
    const prisma = prismaMock();
    prisma.finance_plan_agreements.findFirst.mockResolvedValue({
      id: PLAN,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      payer_ref: PAYER,
      student_id: STUDENT,
    });
    prisma.guardians.findFirst.mockResolvedValue({ user_id: 'payer-user' });
    await expect(
      new FinancePlanAgreementsService(prisma as never).accept(
        principal({ actorId: APPROVER }),
        PLAN,
        {
          intent_id: INTENT,
        },
      ),
    ).rejects.toMatchObject({ status: 403 });
    expect(prisma.finance_plan_events.create).not.toHaveBeenCalled();
  });

  it('matrix guard: the acceptance matrix names each required boundary and matrixComplete requires a recorded mutation receipt for every boundary (mutation receipts themselves are NOT proven here)', () => {
    const text = FINANCE_ACCEPTANCE_MATRIX.map((b) => b.boundary).join(' | ');
    for (const word of [
      'duplicate',
      'scope',
      'callback',
      'race',
      'paging',
      'revocation',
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
      expect(text).toContain(word);
    }
    const recorded = FINANCE_ACCEPTANCE_MATRIX.map((b) => ({
      ...b,
      mutation: 'RECORDED' as const,
      receipt: 'r',
    }));
    expect(matrixComplete(recorded)).toBe(true);
    const oneMissing = recorded.map((b, i) =>
      i === 0 ? { ...b, mutation: 'PENDING' as const } : b,
    );
    expect(matrixComplete(oneMissing)).toBe(false);
  });

  it('BP-FIN-MANUAL-SETTLEMENT-001 BP-FIN-CORRECTION-001 FR-028: legacy money writers are inventoried, the guard denies DISABLED and unlisted routes at the server, and no ledger operation is admitted by the no-profile catalogue once every writer is disposed', () => {
    expect(LEGACY_FINANCE_WRITERS.some((w) => w.disposition === 'LIVE')).toBe(
      false,
    );
    expect(legacyFinanceWritersDisposed()).toBe(true);
    for (const op of FINANCE_ADJUSTMENTS_OPERATIONS) {
      expect(
        isFinanceAdjustmentsOperationAdmitted(
          op,
          legacyFinanceWritersDisposed(),
        ),
      ).toBe(false);
    }
    for (const p of [
      '/finance/payments/mtn/initiate',
      '/finance/payments/airtel/initiate',
    ]) {
      expect(findLegacyFinanceWriter('POST', p)?.disposition).toBe('DISABLED');
    }
    const keys = LEGACY_FINANCE_WRITERS.map((w) => `${w.method} ${w.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const key of [
      'POST /finance/refunds',
      'POST /finance/payments',
      'POST /finance/reconciliation',
    ]) {
      expect(keys).toContain(key);
    }
    const guard = new LegacyFinanceWriterGuard();
    const proto = LegacyProbeController.prototype;
    expect(disabledCode(() => guard.canActivate(routeContext(proto.mtn)))).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
    expect(
      disabledCode(() => guard.canActivate(routeContext(proto.stray))),
    ).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    expect(guard.canActivate(routeContext(proto.update))).toBe(true);
  });

  it('BP-FIN-MANUAL-SETTLEMENT-001 US-18.1: a replay under the same intent returns the one committed settlement, altered replay fields are refused, a concurrent reference reuse yields a 409, and no provider-success state appears', async () => {
    const prisma = prismaMock();
    prisma.ledger_settlements.findFirst.mockResolvedValue(
      settlementRow({
        request_digest: semanticDigest(principal(), settlementDto()),
      }),
    );
    const svc = new FinanceSettlementsService(prisma as never);
    const replay = await svc.record(principal(), settlementDto());
    expect(replay.replayed).toBe(true);
    await expect(
      svc.record(principal(), settlementDto({ amount: '9999.00' })),
    ).rejects.toMatchObject({ status: 409 });
    expect(prisma.ledger_settlements.create).not.toHaveBeenCalled();
    expect(
      prisma.ledger_settlements.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });

    const race = settlementPrisma();
    race.ledger_settlements.create.mockRejectedValue(uniqueViolation());
    await expect(
      new FinanceSettlementsService(race as never).record(
        principal(),
        settlementDto(),
      ),
    ).rejects.toMatchObject({
      status: 409,
    });
    const bank = await new FinanceSettlementsService(
      settlementPrisma() as never,
    ).record(
      principal(),
      settlementDto({ kind: 'bank', reference_namespace: 'bank_reference' }),
    );
    expect(JSON.stringify(bank)).not.toMatch(/provider|completed|success/i);
  });

  it('BP-FIN-CORRECTION-001 US-18.2: a correction appends a balanced linked fact without touching the settlement, a second approval on the same base is refused, and a lost-response retry appends once', async () => {
    const prisma = correctionPrisma([]);
    prisma.ledger_corrections.findFirst.mockResolvedValue(
      correctionRow({ base_version: 0 }),
    );
    prisma.ledger_correction_decisions.create.mockResolvedValue({
      id: 'd',
      request_digest: 'x',
    });
    const svc = new FinanceCorrectionsService(prisma as never);
    await svc.decide(principal({ actorId: APPROVER }), CORRECTION, {
      intent_id: INTENT_2,
      decision: 'approved',
    });
    expect(prisma.ledger_settlements.updateMany).not.toHaveBeenCalled();
    prisma.ledger_corrections.aggregate.mockResolvedValue(
      approvedAggregate([10000n]),
    );
    await expect(
      svc.decide(principal({ actorId: APPROVER }), CORRECTION, {
        intent_id: '15151515-1515-4151-8151-151515151515',
        decision: 'approved',
      }),
    ).rejects.toMatchObject({ status: 409 });
    expect(prisma.ledger_correction_decisions.create).toHaveBeenCalledTimes(1);

    const retry = correctionPrisma();
    retry.ledger_corrections.findFirst.mockResolvedValue(
      correctionRow({
        request_digest: semanticDigest(principal(), prepareDto()),
      }),
    );
    const res = await new FinanceCorrectionsService(retry as never).prepare(
      principal(),
      prepareDto(),
    );
    expect(res.replayed).toBe(true);
    expect(retry.ledger_corrections.create).not.toHaveBeenCalled();
    await expect(
      svc.decide(principal({ actorId: PREPARER }), CORRECTION, {
        intent_id: INTENT_2,
        decision: 'approved',
      }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('BP-FIN-VIEW-001 US-18.3: a payer projection is currency-grouped with pending separated from settled, filtered by that payer inside one repeatable-read snapshot', async () => {
    const prisma = prismaMock();
    prisma.ledger_settlements.groupBy.mockResolvedValue([
      { currency: 'KES', _sum: { amount_minor: 50000n } },
    ]);
    prisma.ledger_corrections.groupBy
      .mockResolvedValueOnce([
        {
          currency: 'KES',
          _sum: { amount_minor: 10000n },
          _count: { _all: 1 },
        },
      ])
      .mockResolvedValueOnce([
        { currency: 'KES', _sum: { amount_minor: 5000n }, _count: { _all: 1 } },
      ]);
    const res = await new FinanceReportsService(prisma as never).view(
      principal(),
      'settlements',
      {
        as_of: '2026-11-01T00:00:00Z',
        payer_ref: PAYER,
      },
    );
    const kes = res.currency_groups[0];
    expect(kes.net_settled.amount).toBe('400.00');
    expect(kes.pending_adjustments.amount).toBe('50.00');
    expect(
      prisma.ledger_settlements.groupBy.mock.calls[0][0].where,
    ).toMatchObject({
      payer_ref: PAYER,
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
    expect(prisma.$transaction.mock.calls[0][1]).toEqual({
      isolationLevel: 'RepeatableRead',
    });
  });

  it('BP-FIN-EXPORT-001 BP-FINANCE-ACCOUNTING-EXPORT-001 US-18.4: an export snapshot binds a cohort digest and discloses irreversibility while accounting export stays unavailable', async () => {
    const prisma = prismaMock();
    prisma.ledger_settlements.findMany.mockResolvedValue([settlementRow()]);
    prisma.ledger_settlements.count.mockResolvedValue(1);
    prisma.finance_exports.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) => ({
        id: 'e',
        ...data,
        revoked_at: null,
      }),
    );
    const body = {
      intent_id: INTENT,
      kind: 'settlements' as const,
      as_of: '2026-11-01T00:00:00Z',
      purpose: 'term audit',
      irreversible_disclosure_acknowledged: true,
    };
    const res = await new FinanceExportsService(prisma as never).generate(
      principal(),
      body,
    );
    expect(res.disclosure).toBe(FINANCE_EXPORT_DISCLOSURE);
    expect(res.cohort_digest).toMatch(/^[0-9a-f]{64}$/);
    const errs = await validate(
      plainToInstance(FinanceAdjustmentsGenerateExportDto, {
        ...body,
        irreversible_disclosure_acknowledged: false,
      }),
    );
    expect(errs.map((e) => e.property)).toContain(
      'irreversible_disclosure_acknowledged',
    );
    expect(accountingExportAdmissible()).toBe(false);
  });

  it('BP-FINANCE-APPROVAL-POLICY-001 US-18.5: a prepared threshold policy is pending until a different actor approves it, and with no policy the gate holds the approval to its default', async () => {
    const row = {
      id: '16161616-1616-4161-8161-161616161616',
      currency: 'KES',
      version: 1,
      single_approver_limit_minor: 500000n,
      aggregation_window_days: 30,
      effective_from: new Date('2026-12-01T00:00:00Z'),
      approval: null,
      request_digest: 'x',
    };
    const prisma = prismaMock();
    prisma.finance_approval_policies.create.mockResolvedValue(row);
    const svc = new FinancePoliciesService(prisma as never);
    const res = await svc.prepareApproval(principal(), {
      intent_id: INTENT,
      currency: 'KES',
      single_approver_limit: '5000.00',
      aggregation_window_days: 30,
      effective_from: '2026-12-01T00:00:00Z',
      policy_source_ref: 'board minute 12',
    });
    expect(res.state).toBe('pending_approval');
    prisma.finance_approval_policies.findFirst.mockResolvedValue({
      ...row,
      prepared_by: PREPARER,
    });
    await expect(
      svc.approveApproval(principal(), row.id, { intent_id: INTENT_2 }),
    ).rejects.toMatchObject({
      status: 403,
    });
    expect(
      prisma.finance_approval_policy_approvals.create,
    ).not.toHaveBeenCalled();
    prisma.finance_approval_policy_approvals.create.mockResolvedValue({
      id: 'a',
      request_digest: 'x',
    });
    await svc.approveApproval(principal({ actorId: APPROVER }), row.id, {
      intent_id: INTENT_2,
    });
    expect(
      prisma.finance_approval_policy_approvals.create,
    ).toHaveBeenCalledTimes(1);
  });

  it('pure-function contract (service paths are proven by FR-025 and FR-026): a missed installment derives review state and payment state never affects education access', () => {
    for (const missed of [1, 2, 5]) {
      const events = [
        'proposed',
        'accepted',
        ...Array<string>(missed).fill('missed_installment'),
      ];
      const state = derivePlanState(events as never);
      expect(state).toBe('review');
      expect(educationAccessAffectedByPaymentState(state)).toBe(false);
    }
    expect(derivePlanState(['proposed'])).toBe('proposed');
    expect(collectionActionPermitted(undefined)).toBe(false);
  });

  it('BP-AID-POLICY-001 BP-AID-APPLICATION-001 BP-AID-DECISION-001 BP-AID-CREDIT-001 BP-AID-APPEAL-001 US-18.7: each aid state is its own disabled operation, applications and appeals never create an award, a conflicted reviewer is excluded, and a credit is a ledger fact that edits no invoice', async () => {
    const aid = FINANCE_ADJUSTMENTS_OPERATIONS.filter((o) =>
      o.id.startsWith('aid.'),
    );
    expect(aid.map((o) => o.id)).toEqual([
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
    expect(aid.every((o) => o.release === 'DISABLED')).toBe(true);

    const policyDto = {
      intent_id: INTENT,
      name: 'Bursary 2027',
      eligibility_ref: 'doc-1',
      prohibited_proxies: [] as string[],
      appeal_policy_ref: 'appeal-1',
      appeal_window_days: 14,
      currency: 'KES',
      budget: '1000.00',
      applications_open_from: '2027-01-01T00:00:00Z',
      applications_close_at: '2027-02-01T00:00:00Z',
    };
    const { FinanceAdjustmentsAidPolicyDto } =
      await import('../dto/finance-adjustments-aid.dto');
    const errs = await validate(
      plainToInstance(FinanceAdjustmentsAidPolicyDto, policyDto),
    );
    expect(errs.map((e) => e.property)).toContain('prohibited_proxies');

    const intake = prismaMock();
    intake.aid_policies.findFirst
      .mockResolvedValueOnce(policyRow())
      .mockResolvedValueOnce(null);
    intake.students.findFirst.mockResolvedValue({ id: STUDENT });
    intake.aid_applications.create.mockResolvedValue({
      id: APPLICATION,
      request_digest: 'x',
    });
    await new AidIntakeService(intake as never).submitApplication(
      principal(),
      {
        intent_id: INTENT,
        policy_id: POLICY,
        student_id: STUDENT,
        evidence_refs: ['f-1'],
        conflicted_reviewer_ids: [],
      },
      new Date('2026-06-01T00:00:00Z'),
    );
    expect(intake.aid_applications.create).toHaveBeenCalledTimes(1);
    expect(intake.aid_decisions.create).not.toHaveBeenCalled();
    expect(intake.aid_credits.create).not.toHaveBeenCalled();

    expect(() =>
      assertReviewerNotConflicted(CONFLICTED, applicationRow()),
    ).toThrow();
    expect(() =>
      assertReviewerNotConflicted(PREPARER, applicationRow()),
    ).toThrow();
    expect(() =>
      assertReviewerNotConflicted(THIRD, applicationRow()),
    ).not.toThrow();

    const decide = (actor: string) => {
      const d = prismaMock();
      d.aid_applications.findFirst.mockResolvedValue(applicationRow());
      d.aid_policies.findFirst
        .mockResolvedValueOnce(policyRow())
        .mockResolvedValueOnce(null);
      d.aid_decisions.aggregate.mockResolvedValue({
        _sum: { award_minor: 0n },
      });
      d.aid_decisions.create.mockResolvedValue({
        id: 'd',
        outcome: 'award',
        request_digest: 'x',
      });
      return {
        d,
        run: () =>
          new AidAwardsService(d as never).decide(
            principal({ actorId: actor }),
            {
              intent_id: INTENT,
              application_id: APPLICATION,
              outcome: 'award',
              award: '400.00',
              reason: 'meets approved criteria',
              notice_ref: 'notice-1',
            },
          ),
      };
    };
    const conflicted = decide(CONFLICTED);
    await expect(conflicted.run()).rejects.toMatchObject({ status: 403 });
    expect(conflicted.d.aid_decisions.create).not.toHaveBeenCalled();
    const human = decide(THIRD);
    await human.run();
    expect(human.d.aid_decisions.create.mock.calls[0][0].data).toMatchObject({
      decided_by: THIRD,
      award_minor: 40000n,
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });

    const credit = prismaMock();
    credit.$queryRaw.mockResolvedValue([{ id: DECISION }]);
    credit.aid_decisions.findFirst.mockResolvedValue(decisionRow());
    credit.invoices.findFirst.mockResolvedValue({
      id: INVOICE,
      students: { organization_id: SCHOOL },
      total_amount: '1000.00',
      amount_paid: '0.00',
      student_id: STUDENT,
      currency: 'KES',
      status: 'issued',
    });
    credit.aid_credits.aggregate.mockResolvedValue({
      _sum: { amount_minor: 0n },
    });
    credit.aid_credits.create.mockResolvedValue({
      id: 'c',
      request_digest: 'x',
    });
    await new AidAwardsService(credit as never).applyCredit(principal(), {
      intent_id: INTENT,
      decision_id: DECISION,
      obligation_id: INVOICE,
      amount: '100.00',
      currency: 'KES',
    });
    expect(credit.aid_credits.create.mock.calls[0][0].data).toMatchObject({
      amount_minor: 10000n,
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
    expect(
      (credit.invoices as unknown as Record<string, unknown>).update,
    ).toBeUndefined();

    const appeal = prismaMock();
    appeal.aid_decisions.findFirst.mockResolvedValue(decisionRow());
    appeal.aid_appeals.create.mockResolvedValue({
      id: 'ap',
      request_digest: 'x',
    });
    await new AidAppealsService(appeal as never).submit(
      principal({ actorId: PREPARER }),
      {
        intent_id: INTENT,
        decision_id: DECISION,
        grounds: 'income changed',
        evidence_refs: ['f-1'],
      },
      new Date('2026-11-05T00:00:00Z'),
    );
    expect(appeal.aid_decisions.updateMany).not.toHaveBeenCalled();
    expect(appeal.aid_decisions.create).not.toHaveBeenCalled();
    expect(appeal.aid_credits.create).not.toHaveBeenCalled();
  });

  it('matrix guard: matrixComplete refuses mock-only evidence and every real-database boundary carries a receipt field (mutation receipts themselves are NOT proven here)', () => {
    expect(FINANCE_ACCEPTANCE_MATRIX.length).toBeGreaterThan(0);
    const mocksOnlyRecorded = FINANCE_ACCEPTANCE_MATRIX.map((b) => ({
      ...b,
      mutation: 'RECORDED' as const,
      receipt: b.receipt,
    }));
    expect(matrixComplete(mocksOnlyRecorded)).toBe(false);
  });
});
