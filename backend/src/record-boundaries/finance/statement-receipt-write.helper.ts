import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { RECORD_BOUNDARY_OPERATIONS as OPS } from '../../common/capabilities/record-boundaries.capabilities';
import {
  assertSameRecordIntent,
  isUniqueViolation,
  moneyString,
  recordIntentDigest,
  recordNotFound,
  scopeNamesLeaf,
  writeRecordAudit,
  type RecordBoundaryDb,
} from '../record-boundary-common.helper';
import {
  lockAuthenticatedSettlement,
  receiptContent,
  type SettlementEvidenceReader,
} from './statement-receipt-settlement.helper';
import type {
  RecordBoundaryReceiptCorrectDto,
  RecordBoundaryReceiptIssueDto,
  RecordBoundaryReceiptResponseDto,
} from './dto/statement-receipt.dto';

export const RECEIPTS_MIGRATION =
  '20261110124521_31_record_boundary_records.sql';

export const RECEIPT_SELECT = {
  id: true,
  tenant_id: true,
  organization_id: true,
  payment_id: true,
  student_id: true,
  version_no: true,
  supersedes_id: true,
  content_digest: true,
  source_version: true,
  currency: true,
  amount: true,
  content: true,
  correction_reason: true,
  request_digest: true,
  issued_by: true,
  issued_at: true,
} as const;

export type ReceiptRow = Prisma.statement_receiptsGetPayload<{
  select: typeof RECEIPT_SELECT;
}>;

export async function supersededBy(
  tx: RecordBoundaryDb,
  row: ReceiptRow,
): Promise<string | null> {
  const next = await tx.statement_receipts.findFirst({
    where: {
      tenant_id: row.tenant_id,
      organization_id: row.organization_id,
      supersedes_id: row.id,
    },
    select: { id: true },
  });
  return next?.id ?? null;
}

export async function receiptView(
  tx: RecordBoundaryDb,
  row: ReceiptRow,
): Promise<RecordBoundaryReceiptResponseDto> {
  return {
    id: row.id,
    payment_id: row.payment_id,
    student_id: row.student_id,
    version_no: row.version_no,
    supersedes_id: row.supersedes_id,
    superseded_by_id: await supersededBy(tx, row),
    content_digest: row.content_digest,
    source_version: row.source_version,
    currency: row.currency,
    amount: moneyString(row.amount),
    content: row.content as Record<string, unknown>,
    correction_reason: row.correction_reason,
    issued_by: row.issued_by,
    issued_at: row.issued_at.toISOString(),
  };
}

/** One receipt in tenant AND leaf school; anything else is a non-disclosing 404. */
export async function scopedReceipt(
  tx: RecordBoundaryDb,
  tenantId: string,
  scope: ActorOrganizationScope,
  where: Prisma.statement_receiptsWhereInput,
): Promise<ReceiptRow> {
  const row = await tx.statement_receipts.findFirst({
    where: { ...where, tenant_id: tenantId },
    select: RECEIPT_SELECT,
  });
  if (!row || !scopeNamesLeaf(scope, row.organization_id))
    throw recordNotFound();
  return row;
}

async function replay(
  tx: RecordBoundaryDb,
  tenantId: string,
  scope: ActorOrganizationScope,
  intentId: string,
  digest: string,
): Promise<RecordBoundaryReceiptResponseDto | null> {
  const prior = await tx.statement_receipts.findFirst({
    where: { tenant_id: tenantId, intent_id: intentId },
    select: RECEIPT_SELECT,
  });
  if (!prior) return null;
  if (!scopeNamesLeaf(scope, prior.organization_id)) throw recordNotFound();
  assertSameRecordIntent(prior.request_digest, digest);
  return receiptView(tx, prior);
}

function notCurrent(message: string): DomainException {
  return new DomainException(ErrorCode.STATEMENT_RECEIPT_NOT_CURRENT, message);
}

/**
 * Issue: one content-addressed receipt per authenticated settlement. Duplicate
 * generation requests for an unchanged settlement resolve to the same receipt;
 * a settlement whose stated facts changed needs a correction, never a second
 * original.
 */
export async function issueReceipt(
  tx: RecordBoundaryDb,
  actorId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
  dto: RecordBoundaryReceiptIssueDto,
  evidence: SettlementEvidenceReader,
): Promise<RecordBoundaryReceiptResponseDto> {
  const digest = recordIntentDigest(OPS.STATEMENT_RECEIPT_ISSUE, dto);
  const replayed = await replay(tx, tenantId, scope, dto.intent_id, digest);
  if (replayed) return replayed;
  const settlement = await lockAuthenticatedSettlement(
    tx,
    tenantId,
    dto.payment_id,
    scope,
    evidence,
  );
  const original = await tx.statement_receipts.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: settlement.organizationId,
      payment_id: settlement.paymentId,
      version_no: 1,
    },
    select: RECEIPT_SELECT,
  });
  if (original) {
    if (original.source_version === settlement.sourceVersion)
      return receiptView(tx, original);
    throw notCurrent(
      'This settlement already has a receipt. Issue a correction instead.',
    );
  }
  return createVersion(
    tx,
    actorId,
    tenantId,
    settlement,
    dto.intent_id,
    digest,
    1,
    null,
    null,
  );
}

/** Correct: a linked new version of the latest receipt; the prior version is never changed. */
export async function correctReceipt(
  tx: RecordBoundaryDb,
  actorId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
  receiptId: string,
  dto: RecordBoundaryReceiptCorrectDto,
  evidence: SettlementEvidenceReader,
): Promise<RecordBoundaryReceiptResponseDto> {
  const digest = recordIntentDigest(OPS.STATEMENT_RECEIPT_CORRECT, dto, {
    receiptId,
  });
  const replayed = await replay(tx, tenantId, scope, dto.intent_id, digest);
  if (replayed) return replayed;
  const base = await scopedReceipt(tx, tenantId, scope, { id: receiptId });
  if (await supersededBy(tx, base)) {
    throw notCurrent(
      'A newer version of this receipt exists. Correct the latest version.',
    );
  }
  const settlement = await lockAuthenticatedSettlement(
    tx,
    tenantId,
    base.payment_id,
    scope,
    evidence,
  );
  if (settlement.sourceVersion === base.source_version) {
    throw new DomainException(
      ErrorCode.STATEMENT_RECEIPT_NO_CHANGE,
      'The settlement has not changed since this receipt. Nothing to correct.',
    );
  }
  return createVersion(
    tx,
    actorId,
    tenantId,
    settlement,
    dto.intent_id,
    digest,
    base.version_no + 1,
    base.id,
    dto.reason,
  );
}

async function createVersion(
  tx: RecordBoundaryDb,
  actorId: string,
  tenantId: string,
  settlement: Awaited<ReturnType<typeof lockAuthenticatedSettlement>>,
  intentId: string,
  requestDigest: string,
  versionNo: number,
  supersedesId: string | null,
  reason: string | null,
): Promise<RecordBoundaryReceiptResponseDto> {
  const { content, digest } = receiptContent(
    settlement,
    versionNo,
    supersedesId,
  );
  let row: ReceiptRow;
  try {
    row = await tx.statement_receipts.create({
      data: {
        tenant_id: tenantId,
        organization_id: settlement.organizationId,
        payment_id: settlement.paymentId,
        student_id: settlement.studentId,
        version_no: versionNo,
        supersedes_id: supersedesId,
        content_digest: digest,
        source_version: settlement.sourceVersion,
        currency: settlement.currency,
        amount: new Prisma.Decimal(settlement.amount),
        content: content as Prisma.InputJsonObject,
        correction_reason: reason,
        intent_id: intentId,
        request_digest: requestDigest,
        issued_by: actorId,
      },
      select: RECEIPT_SELECT,
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw notCurrent(
        'Another receipt version was issued at the same time. Reload it.',
      );
    }
    throw error;
  }
  await writeRecordAudit(tx, {
    tenantId,
    organizationId: settlement.organizationId,
    actorId,
    action: supersedesId
      ? 'STATEMENT_RECEIPT_CORRECT'
      : 'STATEMENT_RECEIPT_ISSUE',
    resourceType: 'StatementReceipt',
    resourceId: row.id,
    changes: {
      payment_id: row.payment_id,
      version_no: row.version_no,
      supersedes_id: row.supersedes_id,
      content_digest: row.content_digest,
    },
  });
  return receiptView(tx, row);
}
