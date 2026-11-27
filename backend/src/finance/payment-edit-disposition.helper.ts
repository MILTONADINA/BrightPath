import { Injectable, applyDecorators } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  grantSchools,
  schoolCapabilityGrants,
} from '../auth/role-grants/school-capability-grants.helper';
import type { FinanceAdjustmentsPrincipal } from '../finance-adjustments/finance-adjustments-admission.guard';
import { FinanceCorrectionsService } from '../finance-adjustments/finance-corrections.service';
import {
  FinanceAdjustmentsCorrectionResponseDto,
  FinanceAdjustmentsPrepareCorrectionDto,
} from '../finance-adjustments/dto/finance-adjustments-correction.dto';
import {
  LEDGER_CURRENCIES,
  fromMinorUnits,
} from '../finance-adjustments/finance-adjustments-money.helper';
import { settlementHeadroom } from '../finance-adjustments/finance-corrections-headroom.helper';
import { notInScope } from '../finance-adjustments/finance-adjustments-scope.helper';
import { disabledOperation } from '../finance-adjustments/legacy/legacy-finance-writer.guard';
import { UpdatePaymentDto } from './dto/update-payment.dto';

/**
 * FR-028 migration step 4 for `PATCH /finance/payments/:id`.
 *
 * The legacy handler wrote `payments` in place: amount, method, reference,
 * receipt, invoice, date, notes and metadata. FR-028 removes every one of
 * those in-place paths, and this helper is the whole disposition:
 *
 *  - money and identity edits answer the standard
 *    `404 RELEASE.OPERATION.DISABLED` before any domain read, so the route can
 *    no longer write `payments` and cannot be used to probe a payment id;
 *  - a status-only edit is an appended correction, not an update: the legacy
 *    payment is resolved to its ledger settlement in the caller's tenant and
 *    leaf school, and `FinanceCorrectionsService.prepare` records the
 *    `reversal` fact with its own intent, digest, headroom compare-and-set and
 *    `finance.correction.prepared` audit write. Approval stays with the
 *    separate approver capability, exactly as for the feature-18 route;
 *  - anything that cannot be expressed as a correction fails closed with the
 *    same disabled answer: no settlement for the payment, an ambiguous
 *    settlement match, a currency outside the ledger table, or a status that
 *    changes no money.
 *
 * Tenant and leaf-school predicates are explicit on every query (Prisma runs
 * as service_role and bypasses RLS). Authority is the grant store's
 * `BP-FIN-CORRECTION-001` capability at exactly one leaf school, never a role
 * label.
 */

/**
 * Request identity the controller has already resolved and failed closed on
 * (401 without an actor, 403 without a tenant). Nothing here is read from the
 * body.
 */
export interface LegacyPaymentEditIdentity {
  tenantId: string;
  actorId: string;
}

/** The status transitions that undo held money; everything else is a no-op fact. */
export const PAYMENT_STATUS_REVERSAL = Object.freeze(['cancelled', 'failed']);

/** The capability that prepares a correction (finance_preparer, LB-07). */
export const PAYMENT_STATUS_CORRECTION_CAPABILITY =
  'BP-FIN-CORRECTION-001' as const;

const OPERATION_ID = 'finance.correction.prepare';

/** VarChar(64) on `ledger_settlements.reference`. */
const REFERENCE_MAX = 64;

/** Fixed namespace for the deterministic status-correction intent (UUIDv5). */
const INTENT_NAMESPACE = '8b1d5b62-6f43-5e0a-9a41-2f5c9d1c4e77';

/** Every field the legacy route used to write in place is refused. */
export function paymentEditFields(dto: UpdatePaymentDto): string[] {
  return Object.keys(dto).filter(
    (key) => (dto as Record<string, unknown>)[key] !== undefined,
  );
}

/**
 * True only for a body that carries `status` and nothing else. `notes` and
 * `metadata` are refused with the money fields: they were the same in-place
 * write path on the same row (FR-028 "no second path may write `payments`").
 */
export function isStatusOnlyPaymentEdit(dto: UpdatePaymentDto): boolean {
  const fields = paymentEditFields(dto);
  return fields.length === 1 && fields[0] === 'status' && !!dto.status;
}

/** `reversal` for a money-removing status, null when the status moves no money. */
export function correctionKindForStatus(
  status: string | undefined,
): 'reversal' | null {
  return status && PAYMENT_STATUS_REVERSAL.includes(status) ? 'reversal' : null;
}

/**
 * Idempotency by intent: one status change of one payment is one attempt, so a
 * retry of the same request replays the prepared correction instead of
 * appending a second one. RFC 4122 UUIDv5 (SHA-1 over a fixed namespace) keeps
 * the value stable across processes and restarts.
 *
 * The attempt is scoped by the latest REFUSED correction on the payment's
 * settlement (`null` = none). A retry before any decision therefore replays the
 * pending correction, a refusal starts a new attempt (the retry prepares a new
 * pending correction instead of handing back the refused one), and an approval
 * leaves the attempt untouched so the retry still replays the applied
 * correction. A decided correction is never rewritten or appended to: only a
 * refusal, which moved no money, opens the next attempt.
 */
export function paymentStatusCorrectionIntent(
  tenantId: string,
  paymentId: string,
  status: string,
  refusedCorrectionId: string | null,
): string {
  const namespace = Buffer.from(INTENT_NAMESPACE.replace(/-/g, ''), 'hex');
  const name = Buffer.from(
    `legacy-payment-status:${tenantId}:${paymentId}:${status}:${
      refusedCorrectionId ?? 'none'
    }`,
    'utf8',
  );
  const bytes = createHash('sha1')
    .update(Buffer.concat([namespace, name]))
    .digest()
    .subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-');
}

/** The caller's one leaf school for the correction-preparer capability. */
async function correctionLeaf(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
): Promise<string> {
  const leaves = grantSchools(
    await schoolCapabilityGrants(prisma, {
      tenantId,
      principalId: actorId,
      capabilities: [PAYMENT_STATUS_CORRECTION_CAPABILITY],
    }),
  );
  // None: no authority. More than one: ambiguous, so refuse rather than guess.
  if (leaves.length !== 1) {
    throw new DomainException(
      ErrorCode.FINANCE_CAPABILITY_DENIED,
      'Not permitted',
    );
  }
  return leaves[0];
}

/** Tenant + leaf predicate on the legacy row itself (never an unscoped id). */
function loadLegacyPayment(
  prisma: PrismaService,
  principal: FinanceAdjustmentsPrincipal,
  paymentId: string,
) {
  return prisma.payments.findFirst({
    where: {
      id: paymentId,
      tenant_id: principal.tenantId,
      organization_id: principal.organizationId,
      deleted_at: null,
    },
    select: {
      id: true,
      receipt_number: true,
      payment_reference: true,
      student_id: true,
      currency: true,
    },
  });
}

/**
 * The settlement fact this legacy payment stands for. `ledger_settlements`
 * carries no legacy payment column, so identity is the receipt or reference
 * the settlement was recorded under, within the same tenant, leaf school and
 * learner. Zero or more than one match is "no single settlement" (fail closed)
 * rather than a guess about which fact a correction would reverse.
 */
async function loadLinkedSettlement(
  prisma: PrismaService,
  principal: FinanceAdjustmentsPrincipal,
  payment: {
    receipt_number: string;
    payment_reference: string | null;
    student_id: string;
  },
) {
  const references = [payment.receipt_number, payment.payment_reference].filter(
    (ref): ref is string =>
      typeof ref === 'string' && ref.length > 0 && ref.length <= REFERENCE_MAX,
  );
  if (references.length === 0) return null;
  const rows = await prisma.ledger_settlements.findMany({
    where: {
      tenant_id: principal.tenantId,
      organization_id: principal.organizationId,
      student_id: payment.student_id,
      reference: { in: [...new Set(references)] },
    },
    select: { id: true, amount_minor: true, currency: true },
    take: 2,
  });
  return rows.length === 1 ? rows[0] : null;
}

/**
 * The latest correction on this settlement that an approver REFUSED, or null
 * when none was refused. A refusal moved no money, so it is what opens the next
 * attempt at the same edit; an approval (or a still-pending correction) must
 * leave the attempt alone or the retry would stop replaying the applied fact.
 * Tenant and leaf predicates are explicit on the query (service_role bypasses
 * RLS).
 */
async function latestRefusedCorrectionId(
  prisma: PrismaService,
  principal: FinanceAdjustmentsPrincipal,
  settlementId: string,
): Promise<string | null> {
  const row = await prisma.ledger_corrections.findFirst({
    where: {
      tenant_id: principal.tenantId,
      organization_id: principal.organizationId,
      source_kind: 'settlement',
      source_id: settlementId,
      decision: { is: { decision: 'refused' } },
    },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    select: { id: true },
  });
  return row?.id ?? null;
}

/** The appended correction request for one legacy status change. */
function statusCorrection(
  tenantId: string,
  payment: { id: string; currency: string | null },
  status: string,
  settlement: { id: string; amount_minor: bigint; currency: string },
  kind: 'reversal',
  baseVersion: number,
  refusedCorrectionId: string | null,
): FinanceAdjustmentsPrepareCorrectionDto {
  const currency = settlement.currency.trim();
  if (!LEDGER_CURRENCIES.includes(currency)) throw disabledOperation();
  if (
    payment.currency &&
    payment.currency.trim().toUpperCase() !== currency.toUpperCase()
  ) {
    throw disabledOperation();
  }
  return {
    intent_id: paymentStatusCorrectionIntent(
      tenantId,
      payment.id,
      status,
      refusedCorrectionId,
    ),
    source_id: settlement.id,
    kind,
    amount: fromMinorUnits(settlement.amount_minor, currency),
    currency,
    base_version: baseVersion,
    reason: `Legacy payment status changed to ${status}`,
    evidence_ref: `legacy-payment-status:${payment.id}`,
  };
}

/** Swagger contract of the split, kept identical to the pre-split handler. */
export const LegacyPaymentEditDocs = () =>
  applyDecorators(
    ApiResponse({
      status: 409,
      description: 'Live or applied payment reversal',
    }),
    ApiParam({ name: 'id', format: 'uuid' }),
    ApiOperation({ summary: 'Update a payment' }),
  );

@Injectable()
export class LegacyPaymentEditDisposition {
  constructor(
    private readonly prisma: PrismaService,
    private readonly corrections: FinanceCorrectionsService,
  ) {}

  async dispose(
    identity: LegacyPaymentEditIdentity,
    paymentId: string,
    dto: UpdatePaymentDto,
  ): Promise<FinanceAdjustmentsCorrectionResponseDto> {
    const { actorId, tenantId } = identity;
    if (!isStatusOnlyPaymentEdit(dto)) throw disabledOperation();
    const status = dto.status as string;
    const kind = correctionKindForStatus(status);
    if (!kind) throw disabledOperation();
    const principal: FinanceAdjustmentsPrincipal = {
      tenantId,
      organizationId: await correctionLeaf(this.prisma, tenantId, actorId),
      actorId,
      operationId: OPERATION_ID,
    };
    const payment = await loadLegacyPayment(this.prisma, principal, paymentId);
    if (!payment) throw notInScope();
    const settlement = await loadLinkedSettlement(
      this.prisma,
      principal,
      payment,
    );
    if (!settlement) throw disabledOperation();
    const head = await settlementHeadroom(this.prisma, principal, settlement);
    const refusedCorrectionId = await latestRefusedCorrectionId(
      this.prisma,
      principal,
      settlement.id,
    );
    const request = statusCorrection(
      tenantId,
      payment,
      status,
      settlement,
      kind,
      head.version,
      refusedCorrectionId,
    );
    return this.corrections.prepare(principal, request);
  }
}
