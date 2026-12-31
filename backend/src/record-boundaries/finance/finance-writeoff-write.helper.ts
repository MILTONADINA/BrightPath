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
  assertSettledBasis,
  assertWriteoffAdmissible,
  lockWriteoffObligation,
  writeoffHeadroom,
} from './finance-writeoff-headroom.helper';
import {
  assertWriteoffWithinPolicy,
  resolveApprovedWriteoffPolicy,
} from './finance-writeoff-policy.helper';
import type {
  RecordBoundaryWriteoffApproveDto,
  RecordBoundaryWriteoffPrepareDto,
  RecordBoundaryWriteoffResponseDto,
} from './dto/finance-writeoff.dto';
import { callerCursorArgs } from '../../common/keyset-pagination.helper';

export const WRITEOFFS_MIGRATION =
  '20261110124521_31_record_boundary_records.sql';

export const WRITEOFF_SELECT = {
  id: true,
  tenant_id: true,
  organization_id: true,
  invoice_id: true,
  student_id: true,
  currency: true,
  amount: true,
  reason: true,
  policy_version_id: true,
  basis_total_amount: true,
  basis_amount_paid: true,
  prepared_by: true,
  prepared_at: true,
  request_digest: true,
} as const;

type WriteoffRow = Prisma.finance_writeoffsGetPayload<{
  select: typeof WRITEOFF_SELECT;
}>;
type ApprovalRow = { approved_by: string; approved_at: Date } | null;

export function writeoffView(
  row: WriteoffRow,
  approval: ApprovalRow,
): RecordBoundaryWriteoffResponseDto {
  return {
    id: row.id,
    invoice_id: row.invoice_id,
    student_id: row.student_id,
    currency: row.currency,
    amount: moneyString(row.amount),
    reason: row.reason,
    state: approval ? 'APPROVED' : 'PREPARED',
    policy_version_id: row.policy_version_id,
    basis_total_amount: moneyString(row.basis_total_amount),
    basis_amount_paid: moneyString(row.basis_amount_paid),
    prepared_by: row.prepared_by,
    prepared_at: row.prepared_at.toISOString(),
    approved_by: approval?.approved_by ?? null,
    approved_at: approval?.approved_at.toISOString() ?? null,
  };
}

async function approvalOf(
  tx: RecordBoundaryDb,
  row: WriteoffRow,
): Promise<ApprovalRow> {
  return tx.finance_writeoff_approvals.findFirst({
    where: {
      tenant_id: row.tenant_id,
      organization_id: row.organization_id,
      writeoff_id: row.id,
    },
    select: { approved_by: true, approved_at: true },
  });
}

/** Read one write-off inside tenant AND leaf school; anything else is a non-disclosing 404. */
export async function scopedWriteoff(
  tx: RecordBoundaryDb,
  tenantId: string,
  scope: ActorOrganizationScope,
  where: Prisma.finance_writeoffsWhereInput,
): Promise<WriteoffRow> {
  const row = await tx.finance_writeoffs.findFirst({
    where: { ...where, tenant_id: tenantId },
    select: WRITEOFF_SELECT,
  });
  if (!row || !scopeNamesLeaf(scope, row.organization_id))
    throw recordNotFound();
  return row;
}

/**
 * Prepare: an append-only, policy-bound fact of one exact amount. The original
 * invoice, its payments and their receipts are never changed by a write-off,
 * so every original receipt stays attributable to its settlement.
 */
export async function prepareWriteoff(
  tx: RecordBoundaryDb,
  actorId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
  dto: RecordBoundaryWriteoffPrepareDto,
): Promise<RecordBoundaryWriteoffResponseDto> {
  const digest = recordIntentDigest(OPS.WRITEOFF_PREPARE, dto);
  const prior = await tx.finance_writeoffs.findFirst({
    where: { tenant_id: tenantId, intent_id: dto.intent_id },
    select: WRITEOFF_SELECT,
  });
  if (prior) {
    if (!scopeNamesLeaf(scope, prior.organization_id)) throw recordNotFound();
    assertSameRecordIntent(prior.request_digest, digest);
    return writeoffView(prior, await approvalOf(tx, prior));
  }
  const obligation = await lockWriteoffObligation(
    tx,
    tenantId,
    dto.invoice_id,
    scope,
  );
  const amount = new Prisma.Decimal(dto.amount);
  assertSettledBasis(
    obligation,
    new Prisma.Decimal(dto.expected_amount_paid),
    null,
  );
  const headroom = await writeoffHeadroom(tx, tenantId, obligation, null);
  assertWriteoffAdmissible(obligation, dto.currency, amount, headroom);
  const policy = assertWriteoffWithinPolicy(
    await resolveApprovedWriteoffPolicy(tenantId, obligation.organizationId),
    obligation.currency,
    amount,
  );
  const row = await tx.finance_writeoffs.create({
    data: {
      tenant_id: tenantId,
      organization_id: obligation.organizationId,
      invoice_id: obligation.invoiceId,
      student_id: obligation.studentId,
      intent_id: dto.intent_id,
      request_digest: digest,
      currency: obligation.currency,
      amount,
      reason: dto.reason,
      policy_version_id: policy.policyVersionId,
      basis_total_amount: obligation.totalAmount,
      basis_amount_paid: obligation.amountPaid,
      prepared_by: actorId,
    },
    select: WRITEOFF_SELECT,
  });
  await writeRecordAudit(tx, {
    tenantId,
    organizationId: obligation.organizationId,
    actorId,
    action: 'FINANCE_WRITEOFF_PREPARE',
    resourceType: 'FinanceWriteoff',
    resourceId: row.id,
    changes: {
      invoice_id: row.invoice_id,
      currency: row.currency,
      amount: moneyString(row.amount),
      headroom_before: moneyString(headroom),
      policy_version_id: row.policy_version_id,
    },
  });
  return writeoffView(row, null);
}

/**
 * Approve: a separate principal re-proves the decision under the obligation
 * lock. A settled amount that moved since preparation, a second approval, an
 * amount above the current headroom or a policy that is no longer current all
 * refuse; nothing is clamped or partially approved.
 */
export async function approveWriteoff(
  tx: RecordBoundaryDb,
  actorId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
  writeoffId: string,
  dto: RecordBoundaryWriteoffApproveDto,
): Promise<RecordBoundaryWriteoffResponseDto> {
  const digest = recordIntentDigest(OPS.WRITEOFF_APPROVE, dto, { writeoffId });
  const prior = await tx.finance_writeoff_approvals.findFirst({
    where: { tenant_id: tenantId, intent_id: dto.intent_id },
    select: { writeoff_id: true, request_digest: true },
  });
  if (prior) {
    assertSameRecordIntent(prior.request_digest, digest);
    const row = await scopedWriteoff(tx, tenantId, scope, {
      id: prior.writeoff_id,
    });
    return writeoffView(row, await approvalOf(tx, row));
  }
  const row = await scopedWriteoff(tx, tenantId, scope, { id: writeoffId });
  if (row.prepared_by === actorId) {
    throw new DomainException(
      ErrorCode.FINANCE_WRITEOFF_SEPARATION_REQUIRED,
      'The approver of a write-off must be a different person from its preparer.',
    );
  }
  if (await approvalOf(tx, row)) {
    throw new DomainException(
      ErrorCode.FINANCE_WRITEOFF_STATE_CONFLICT,
      'This write-off has already been decided.',
    );
  }
  const obligation = await lockWriteoffObligation(
    tx,
    tenantId,
    row.invoice_id,
    scope,
  );
  if (obligation.organizationId !== row.organization_id) throw recordNotFound();
  assertSettledBasis(obligation, row.basis_amount_paid, row.basis_total_amount);
  const amount = new Prisma.Decimal(row.amount);
  const headroom = await writeoffHeadroom(tx, tenantId, obligation, row.id);
  assertWriteoffAdmissible(obligation, row.currency, amount, headroom);
  const policy = assertWriteoffWithinPolicy(
    await resolveApprovedWriteoffPolicy(tenantId, row.organization_id),
    row.currency,
    amount,
  );
  if (policy.policyVersionId !== row.policy_version_id) {
    throw new DomainException(
      ErrorCode.FINANCE_WRITEOFF_STATE_CONFLICT,
      'The write-off policy changed since preparation. Prepare the write-off again.',
    );
  }
  try {
    await tx.finance_writeoff_approvals.create({
      data: {
        tenant_id: tenantId,
        organization_id: row.organization_id,
        writeoff_id: row.id,
        intent_id: dto.intent_id,
        request_digest: digest,
        prepared_by: row.prepared_by,
        approved_by: actorId,
      },
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new DomainException(
        ErrorCode.FINANCE_WRITEOFF_STATE_CONFLICT,
        'This write-off has already been decided.',
      );
    }
    throw error;
  }
  await writeRecordAudit(tx, {
    tenantId,
    organizationId: row.organization_id,
    actorId,
    action: 'FINANCE_WRITEOFF_APPROVE',
    resourceType: 'FinanceWriteoff',
    resourceId: row.id,
    changes: {
      invoice_id: row.invoice_id,
      currency: row.currency,
      amount: moneyString(row.amount),
      headroom_before: moneyString(headroom),
      prepared_by: row.prepared_by,
    },
  });
  return writeoffView(row, await approvalOf(tx, row));
}

/** Bounded keyset page of one obligation's write-offs, newest first. */
export async function listWriteoffs(
  tx: RecordBoundaryDb,
  tenantId: string,
  scope: ActorOrganizationScope,
  invoiceId: string,
  after: string | undefined,
  limit: number,
): Promise<{
  data: RecordBoundaryWriteoffResponseDto[];
  nextCursor: string | null;
}> {
  const organizationIds = scope.tenantWide ? [] : scope.organizationIds;
  const rows = await tx.finance_writeoffs.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: { in: organizationIds },
      invoice_id: invoiceId,
    },
    select: WRITEOFF_SELECT,
    orderBy: [{ prepared_at: 'desc' }, { id: 'desc' }],
    take: limit + 1,
    ...callerCursorArgs(after),
  });
  const page = rows.slice(0, limit);
  const data: RecordBoundaryWriteoffResponseDto[] = [];
  for (const row of page)
    data.push(writeoffView(row, await approvalOf(tx, row)));
  return {
    data,
    nextCursor: rows.length > limit ? page[page.length - 1].id : null,
  };
}
