import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  readGenerationRows,
  snapshotFromRows,
  type AuthoritySnapshot,
} from '../tenancy-lifecycle/authority-generation.helper';
import type { FinanceAdjustmentsPrincipal } from '../finance-adjustments/finance-adjustments-admission.guard';
import {
  FinanceAdjustmentsRecordSettlementDto,
  FinanceAdjustmentsSettlementResponseDto,
  SETTLEMENT_NAMESPACE,
} from '../finance-adjustments/dto/finance-adjustments-settlement.dto';
import { FinanceSettlementsService } from '../finance-adjustments/finance-settlements.service';
import { FINANCE_ADJUSTMENTS_LIST_A } from '../auth/role-grants/role-grant-module-adapters';
import {
  grantSchools,
  schoolCapabilityGrants,
} from '../auth/role-grants/school-capability-grants.helper';
import {
  assertPaymentDateNotFuture,
  currentPaymentDateForWrite,
} from './payment-date-guard';
import type { CreatePaymentDto } from './dto/create-payment.dto';
import type { RecordPaymentDto } from '../financial/record-payment.dto';
import {
  custodyEvidenceRef,
  ledgerReference,
  legacySettlementIntentId,
  settlementKindForMethod,
} from './legacy-settlement-delegation.helper';
import {
  resolvePayer,
  resolveSettlementContext,
  type LegacySettlementInput,
} from './legacy-settlement-context.helper';

/** Server-derived caller: the JWT principal only, never a body or query field. */
export interface LegacySettlementCaller {
  user?: { sub?: string; tenant_id?: string };
  authoritySnapshot?: AuthoritySnapshot;
}

/**
 * FR-028 R1: delegate the LIVE legacy school-fee payment routes to the
 * feature-18 manual settlement, without writing `payments` or touching an
 * invoice balance.
 *
 * The legacy handlers hold no admission guard, so this service reproduces the
 * two server-side facts that guard would have supplied: the single leaf school
 * where the actor holds the settlement capability (grant store only, ADR-006)
 * and the operation-scoped principal. Every read carries the tenant and leaf
 * predicate explicitly because Prisma uses service_role and bypasses RLS.
 * The ledger service owns the write, its intent idempotency, its compare-and-set
 * headroom and the `finance.settlement.recorded` audit fact.
 */
@Injectable()
export class LegacySettlementDelegationService {
  private readonly logger = new Logger('FinanceAdjustmentsDenial');

  constructor(
    private readonly prisma: PrismaService,
    private readonly settlements: FinanceSettlementsService,
  ) {}

  /** POST /finance/payments (CreatePaymentDto). */
  recordCreatePayment(
    caller: LegacySettlementCaller,
    dto: CreatePaymentDto,
  ): Promise<FinanceAdjustmentsSettlementResponseDto> {
    return this.record(caller, {
      route: 'POST /finance/payments',
      paymentMethod: dto.payment_method,
      reference: dto.receipt_number,
      amount: dto.amount,
      capturedOn: dto.payment_date,
      studentId: dto.student_id,
      invoiceId: dto.invoice_id,
    });
  }

  /** POST /financial/payments (RecordPaymentDto). */
  recordFinancialPayment(
    caller: LegacySettlementCaller,
    dto: RecordPaymentDto,
  ): Promise<FinanceAdjustmentsSettlementResponseDto> {
    return this.record(caller, {
      route: 'POST /financial/payments',
      paymentMethod: dto.payment_method,
      reference: dto.transaction_reference,
      amount: dto.amount,
      capturedOn: dto.payment_date,
      studentId: dto.student_id,
      invoiceId: dto.invoice_id,
    });
  }

  private async record(
    caller: LegacySettlementCaller,
    input: LegacySettlementInput,
  ): Promise<FinanceAdjustmentsSettlementResponseDto> {
    const tenantId = caller.user?.tenant_id;
    const actorId = caller.user?.sub;
    if (!tenantId || !actorId) throw forbidden();
    const principal = await this.resolvePrincipal(tenantId, actorId);
    if (caller.authoritySnapshot)
      principal.authoritySnapshot = caller.authoritySnapshot;
    const kind = settlementKindForMethod(input.paymentMethod);
    const reference = ledgerReference(input.reference);
    const { studentId, currency, obligationId } =
      await resolveSettlementContext(this.prisma, principal, input);
    const payerRef = await resolvePayer(this.prisma, tenantId, studentId);
    const captured = input.capturedOn
      ? await assertPaymentDateNotFuture(
          this.prisma,
          tenantId,
          input.capturedOn,
        )
      : undefined;
    const capturedOn = (
      captured ?? (await currentPaymentDateForWrite(this.prisma, tenantId))
    )
      .toISOString()
      .slice(0, 10);
    const dto: FinanceAdjustmentsRecordSettlementDto = {
      intent_id: legacySettlementIntentId(tenantId, kind, reference),
      kind,
      reference_namespace: SETTLEMENT_NAMESPACE[kind],
      reference,
      student_id: studentId,
      payer_ref: payerRef,
      captured_on: capturedOn,
      amount: input.amount,
      currency,
      custody_evidence_ref: custodyEvidenceRef(input.route, reference),
      custody_holder_id: actorId,
      ...(obligationId ? { proposed_obligation_id: obligationId } : {}),
    };
    // Resolve the actor user id to a current staff id inside the money transaction.
    return this.settlements.record(principal, dto, 'actor_user_id');
  }

  /**
   * The one leaf school where the actor currently holds the record-manual
   * settlement capability (the catalogue capability behind
   * `finance.settlement.record`). Zero schools is a denial; more than one is
   * ambiguous for money and is also denied (ADR-006).
   */
  private async resolvePrincipal(
    tenantId: string,
    actorId: string,
  ): Promise<FinanceAdjustmentsPrincipal> {
    const operationId = 'finance.settlement.record_manual';
    const authoritySnapshot = snapshotFromRows(
      tenantId,
      actorId,
      await readGenerationRows(this.prisma, tenantId, actorId),
    );
    const grants = await schoolCapabilityGrants(this.prisma, {
      tenantId,
      principalId: actorId,
      capabilities: FINANCE_ADJUSTMENTS_LIST_A[operationId] ?? [],
    });
    const leaves = grantSchools(grants);
    if (leaves.length !== 1) {
      this.logger.warn(
        JSON.stringify({
          event: 'finance.access.denied',
          operationId,
          reason: leaves.length === 0 ? 'capability_missing' : 'ambiguous_leaf',
        }),
      );
      throw forbidden();
    }
    return {
      tenantId,
      organizationId: leaves[0],
      actorId,
      operationId,
      authoritySnapshot,
    };
  }
}

function forbidden(): DomainException {
  return new DomainException(
    ErrorCode.FINANCE_CAPABILITY_DENIED,
    'Not permitted',
  );
}
