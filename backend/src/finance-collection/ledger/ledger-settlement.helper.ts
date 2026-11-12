import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import {
  assertSameIntent,
  exactMoney,
  semanticDigest,
} from '../finance-collection-intent.helper';
import { writeLedgerAudit } from './ledger-audit.helper';
import { ledgerOrganizationWhere } from './ledger-headroom.helper';

type Tx = Prisma.TransactionClient;

/**
 * FR-010 / FR-029 seam: the ONLY ways a settled fact can come into existence.
 * No HTTP route in this group calls them; the manual-settlement (FR-029) and
 * provider (FR-023/026) owners wire them behind their own capability and
 * evidence checks. An initiation, acceptance, redirect, timeout, SMS or client
 * assertion never reaches either function (SC-003).
 */

/**
 * Record one manual settlement (state 'manual') for one learner. The caller
 * must hold the tenant finance writer lock. A reused bank reference in the
 * same school is refused by a unique constraint, so two concurrent
 * submissions with one reference yield at most one settlement
 * (BP-BLUEPRINT-0259-R02-AC-001).
 */
export async function recordManualLedgerSettlement(
  tx: Tx,
  args: {
    tenantId: string;
    scope: ActorOrganizationScope;
    actorId: string;
    intentId: string;
    studentId: string;
    payerRef: string | null;
    amount: string;
    currency: string;
    bankReference: string | null;
    sourcePaymentId?: string | null;
  },
) {
  const amount = exactMoney(args.amount);
  const digest = semanticDigest('finance.settlement.manual', {
    student_id: args.studentId,
    payer_ref: args.payerRef,
    amount: args.amount,
    currency: args.currency,
    bank_reference: args.bankReference,
    source_payment_id: args.sourcePaymentId ?? null,
  });
  const replay = await tx.collection_settlements.findFirst({
    where: {
      tenant_id: args.tenantId,
      intent_id: args.intentId,
      ...ledgerOrganizationWhere(args.scope),
    },
  });
  if (replay) {
    assertSameIntent(replay.semantic_digest, digest);
    return replay;
  }
  const student = await tx.students.findFirst({
    where: {
      id: args.studentId,
      tenant_id: args.tenantId,
      ...ledgerOrganizationWhere(args.scope),
    },
    select: { id: true, organization_id: true },
  });
  if (!student) throw new NotFoundException('Learner not found');
  const row = await tx.collection_settlements.create({
    data: {
      tenant_id: args.tenantId,
      organization_id: student.organization_id,
      student_id: student.id,
      payer_ref: args.payerRef,
      amount,
      currency: args.currency,
      state: 'manual',
      origin: 'manual',
      source_payment_id: args.sourcePaymentId ?? null,
      bank_reference: args.bankReference,
      intent_id: args.intentId,
      semantic_digest: digest,
      recorded_by: args.actorId,
    },
  });
  await writeLedgerAudit(tx, {
    tenantId: args.tenantId,
    actorId: args.actorId,
    resourceType: 'LedgerSettlement',
    resourceId: row.id,
    action: 'finance.settlement.manual_recorded',
  });
  return row;
}

/** Authenticated, account-bound conclusive provider outcome. */
export interface AuthenticatedProviderSettlementOutcome {
  readonly tenantId: string;
  /** School the admitted merchant account routes to (FR-001 leaf scope). */
  readonly organizationId: string;
  readonly settlementId: string;
  readonly providerAccountRef: string;
  readonly providerEventId: string;
  readonly outcome: 'captured' | 'failed' | 'indeterminate';
}

const mintedOutcomes = new WeakSet<object>();

/** For the provider verifier only, after authenticating the raw evidence. */
export function mintAuthenticatedProviderSettlementOutcome(
  fields: AuthenticatedProviderSettlementOutcome,
): AuthenticatedProviderSettlementOutcome {
  const outcome = Object.freeze({ ...fields });
  mintedOutcomes.add(outcome);
  return outcome;
}

/**
 * Move one provider settlement from accepted/indeterminate to its conclusive
 * outcome. Only 'captured' makes it settled value; an indeterminate outcome
 * keeps everything reserved and allocates nothing. Compare-and-set on
 * version; the DB trigger refuses any other transition.
 */
export async function applyProviderSettlementOutcome(
  tx: Tx,
  outcome: AuthenticatedProviderSettlementOutcome,
) {
  if (!mintedOutcomes.has(outcome)) {
    throw new DomainException(
      ErrorCode.FINANCE_PROVIDER_EVIDENCE_REQUIRED,
      'A provider settlement outcome requires authenticated evidence',
    );
  }
  const row = await tx.collection_settlements.findFirst({
    where: {
      id: outcome.settlementId,
      tenant_id: outcome.tenantId,
      organization_id: outcome.organizationId,
      origin: 'provider',
      provider_account_ref: outcome.providerAccountRef,
    },
  });
  if (!row) throw new NotFoundException('Settlement not found');
  if (row.state === outcome.outcome) return row;
  if (!['accepted', 'indeterminate'].includes(row.state)) {
    throw new DomainException(
      ErrorCode.FINANCE_SETTLEMENT_NOT_CONCLUSIVE,
      'This settlement already has a conclusive outcome',
    );
  }
  const moved = await tx.collection_settlements.updateMany({
    where: {
      id: row.id,
      tenant_id: row.tenant_id,
      organization_id: row.organization_id,
      version: row.version,
    },
    data: {
      state: outcome.outcome,
      evidence_ref: outcome.providerEventId,
      version: { increment: 1 },
      updated_at: new Date(),
    },
  });
  if (moved.count !== 1) {
    throw new DomainException(
      ErrorCode.FINANCE_HEADROOM_EXCEEDED,
      'This settlement changed concurrently; nothing was recorded',
    );
  }
  await writeLedgerAudit(tx, {
    tenantId: row.tenant_id,
    actorId: null,
    resourceType: 'LedgerSettlement',
    resourceId: row.id,
    action: `finance.settlement.provider_${outcome.outcome}`,
  });
  return { ...row, state: outcome.outcome, version: row.version + 1 };
}
