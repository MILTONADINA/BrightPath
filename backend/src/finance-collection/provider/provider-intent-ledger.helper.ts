import {
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { invoiceOrganizationWhere } from '../../finance/finance-organization-scope.helper';
import { chargeableBalance } from '../../finance/finance-chargeable-balance.helper';
import type {
  FinanceCollectionProviderIntentResponseDto,
  ProviderEvidenceConflict,
  ProviderIntentState,
} from './dto/finance-collection-provider.dto';

type Tx = Prisma.TransactionClient;

/**
 * Intent states that still hold obligation headroom. `settled` keeps its claim
 * until the ledger group allocates it, so headroom is never over-reserved;
 * only `failed` (proven no effect, or conclusive provider failure) releases.
 */
export const HEADROOM_HOLDING_STATES: ProviderIntentState[] = [
  'reserved',
  'indeterminate',
  'settled',
];
const CLOSED_OBLIGATION_STATUSES = [
  'cancelled',
  'void',
  'voided',
  'draft',
  'paid',
];

export interface ProviderObligation {
  id: string;
  organizationId: string;
  studentId: string;
  currency: string | null;
  headroom: Prisma.Decimal;
}

/**
 * Load one obligation inside the caller's school scope and compute the exact
 * shared aid-aware headroom less amounts held by provider intents.
 * Callers hold the tenant finance writer
 * lock, so two concurrent initiations cannot both take the last headroom.
 */
export async function loadProviderObligation(
  tx: Tx,
  args: { tenantId: string; invoiceId: string; scope: ActorOrganizationScope },
): Promise<ProviderObligation> {
  const invoice = await tx.invoices.findFirst({
    where: {
      id: args.invoiceId,
      tenant_id: args.tenantId,
      deleted_at: null,
      ...invoiceOrganizationWhere(args.scope, args.tenantId),
    },
    select: {
      id: true,
      student_id: true,
      total_amount: true,
      amount_paid: true,
      currency: true,
      status: true,
      students: { select: { organization_id: true } },
    },
  });
  if (!invoice) throw new NotFoundException('Obligation not found');
  const organizationId = invoice.students?.organization_id;
  if (!organizationId || !args.scope.organizationIds.includes(organizationId)) {
    throw new NotFoundException('Obligation not found');
  }
  if (CLOSED_OBLIGATION_STATUSES.includes(invoice.status)) {
    throw new UnprocessableEntityException(
      'This obligation is not open for payment',
    );
  }
  const where = {
    tenant_id: args.tenantId,
    organization_id: organizationId,
    invoice_id: invoice.id,
  };
  const [chargeable, held] = await Promise.all([
    chargeableBalance(tx, {
      tenantId: args.tenantId,
      invoiceId: invoice.id,
      organizationId,
      totalAmount: invoice.total_amount,
      amountPaid: invoice.amount_paid,
    }),
    tx.provider_intents.aggregate({
      where: { ...where, state: { in: HEADROOM_HOLDING_STATES } },
      _sum: { reserved_amount: true },
    }),
  ]);
  const headroom = chargeable.minus(held._sum.reserved_amount ?? 0);
  return {
    id: invoice.id,
    organizationId,
    studentId: invoice.student_id,
    currency: invoice.currency,
    headroom,
  };
}

/** Find a prior reservation of this client intent inside the caller's schools. */
export function findIntentReplay(
  tx: Tx,
  tenantId: string,
  scope: ActorOrganizationScope,
  intentId: string,
) {
  return tx.provider_intents.findFirst({
    where: {
      tenant_id: tenantId,
      intent_id: intentId,
      organization_id: { in: scope.organizationIds },
    },
  });
}

/** Read one intent by id inside the caller's schools (uniform 404 otherwise). */
export async function loadIntentInScope(
  tx: Tx,
  tenantId: string,
  scope: ActorOrganizationScope,
  id: string,
) {
  const row = await tx.provider_intents.findFirst({
    where: {
      id,
      tenant_id: tenantId,
      organization_id: { in: scope.organizationIds },
    },
  });
  if (!row) throw new NotFoundException('Payment intent not found');
  return row;
}

export interface ProviderIntentRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  intent_id: string;
  effect_id: string;
  catalogue_operation_id: string;
  provider_account_ref: string;
  invoice_id: string;
  state: string;
  reserved_amount: Prisma.Decimal;
  currency: string;
  semantic_digest: string;
  idempotency_key: string;
  dispatched_at: Date | null;
  evidence_conflict: string | null;
  version: number;
}

export function toIntentResponse(
  row: ProviderIntentRow,
): FinanceCollectionProviderIntentResponseDto {
  return {
    id: row.id,
    intent_id: row.intent_id,
    effect_id: row.effect_id,
    catalogue_operation_id: row.catalogue_operation_id,
    invoice_id: row.invoice_id,
    state: row.state as ProviderIntentState,
    reserved_amount: new Prisma.Decimal(row.reserved_amount).toFixed(2),
    currency: row.currency,
    evidence_conflict: (row.evidence_conflict ??
      null) as ProviderEvidenceConflict | null,
    version: row.version,
  };
}
