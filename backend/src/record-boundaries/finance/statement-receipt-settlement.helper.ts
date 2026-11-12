import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { normalizeCurrencyCode } from '../../common/iso-currency';
import { DEFAULT_CURRENCY } from '../../finance/currency-default';
import { lockAndAssertPaymentRelations } from '../../finance/finance-exact-relation-guard.helper';
import { paymentOrganizationWhere } from '../../finance/finance-organization-scope.helper';
import {
  assertOperationApproved,
  moneyString,
  recordDigest,
  recordNotFound,
  scopeNamesLeaf,
  type RecordBoundaryDb,
} from '../record-boundary-common.helper';

/**
 * FR-034 / BP-BLUEPRINT-0267-R01-AC-001: a receipt is issued only from an
 * authenticated settlement. A success redirect or an accepted provider request
 * is not a settlement and never yields a settled receipt.
 *
 * FIRST_SCHOOL_PORTAL_V1 does not admit receipt issue, correction or delivery
 * (they wait on LB-05 / OWNER-EXPORT-001), and no source of authenticated
 * settlement evidence is approved, so the evidence reader resolves nothing and
 * every issue is refused even once the profile admits it.
 */

export function isStatementReceiptProfileApproved(): boolean {
  return false;
}

export function assertStatementReceiptProfileApproved(): void {
  assertOperationApproved(
    isStatementReceiptProfileApproved(),
    ErrorCode.STATEMENT_RECEIPT_NOT_APPROVED,
    'Receipts are not enabled for this school yet.',
  );
}

/** Payment states that are a recorded settlement; everything else refuses first. */
const SETTLED_PAYMENT_STATUSES = new Set(['completed', 'paid']);

export interface AuthenticatedSettlementEvidence {
  /** Opaque reference to the authenticating fact (e.g. a verified webhook event id). */
  evidenceRef: string;
  authenticatedAt: Date;
}

/**
 * Where proof of an authenticated settlement comes from. No reader is approved
 * (which provider events, which staff cash-recording act and which bank
 * reconciliation count is an open LB-05 question), so the default reads none.
 */
export interface SettlementEvidenceReader {
  read(
    tx: RecordBoundaryDb,
    tenantId: string,
    paymentId: string,
  ): Promise<AuthenticatedSettlementEvidence | null>;
}

export const NO_APPROVED_SETTLEMENT_EVIDENCE: SettlementEvidenceReader = {
  read: async () => null,
};

const PAYMENT_SELECT = {
  id: true,
  tenant_id: true,
  student_id: true,
  invoice_id: true,
  receipt_number: true,
  amount: true,
  currency: true,
  payment_date: true,
  status: true,
  students: { select: { organization_id: true } },
} as const;

type SettlementPayment = Prisma.paymentsGetPayload<{ select: typeof PAYMENT_SELECT }>;

export interface LockedSettlement {
  paymentId: string;
  studentId: string;
  organizationId: string;
  currency: string;
  amount: string;
  /** Digest of the settlement fields a receipt states. */
  sourceVersion: string;
  /** Canonical receipt content, without version lineage. */
  body: Record<string, string | null>;
}

function settlementBody(
  payment: SettlementPayment,
  evidence: AuthenticatedSettlementEvidence,
): Record<string, string | null> {
  return {
    kind: 'statement_receipt',
    payment_id: payment.id,
    receipt_number: payment.receipt_number,
    student_id: payment.student_id,
    invoice_id: payment.invoice_id ?? null,
    amount: moneyString(payment.amount),
    currency: normalizeCurrencyCode(payment.currency ?? DEFAULT_CURRENCY),
    payment_date: payment.payment_date.toISOString().slice(0, 10),
    settlement_evidence_ref: evidence.evidenceRef,
  };
}

/**
 * Lock one settlement in tenant AND its leaf school and prove it is an
 * authenticated settlement. Refusals happen before any receipt exists.
 */
export async function lockAuthenticatedSettlement(
  tx: RecordBoundaryDb,
  tenantId: string,
  paymentId: string,
  scope: ActorOrganizationScope,
  evidenceReader: SettlementEvidenceReader,
): Promise<LockedSettlement> {
  const where: Prisma.paymentsWhereInput = {
    id: paymentId,
    tenant_id: tenantId,
    deleted_at: null,
    ...paymentOrganizationWhere(scope, tenantId),
  };
  const visible = await tx.payments.findFirst({ where, select: PAYMENT_SELECT });
  const organizationId = visible?.students?.organization_id ?? null;
  if (!visible || !organizationId || !scopeNamesLeaf(scope, organizationId)) {
    throw recordNotFound();
  }
  await lockAndAssertPaymentRelations(tx, {
    tenantId,
    paymentId,
    context: 'Statement receipt settlement',
    actorScope: scope,
  });
  const payment = await tx.payments.findFirst({ where, select: PAYMENT_SELECT });
  if (!payment || payment.students?.organization_id !== organizationId) {
    throw recordNotFound();
  }
  const evidence = SETTLED_PAYMENT_STATUSES.has(payment.status)
    ? await evidenceReader.read(tx, tenantId, payment.id)
    : null;
  if (!evidence) {
    throw new DomainException(
      ErrorCode.STATEMENT_RECEIPT_SETTLEMENT_NOT_AUTHENTICATED,
      'This payment is not an authenticated settlement yet. No receipt was issued.',
    );
  }
  const body = settlementBody(payment, evidence);
  return {
    paymentId: payment.id,
    studentId: payment.student_id,
    organizationId,
    currency: body.currency as string,
    amount: body.amount as string,
    sourceVersion: recordDigest(body),
    body,
  };
}

/** Content of one receipt version; the digest covers lineage so every version is distinct. */
export function receiptContent(
  settlement: LockedSettlement,
  versionNo: number,
  supersedesId: string | null,
): { content: Record<string, unknown>; digest: string } {
  const content = {
    ...settlement.body,
    source_version: settlement.sourceVersion,
    version_no: versionNo,
    supersedes_id: supersedesId,
  };
  return { content, digest: recordDigest(content) };
}
