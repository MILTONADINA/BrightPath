import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { lockFinanceTenantWriter } from '../../finance/finance-exact-relation-guard.helper';
import { TERMINAL_CREDIT_STATUSES } from '../../finance/invoice-status';
import { ENROLLED_STATUSES } from '../../students/enrollment-status';
import { writeFinanceCollectionAudit } from '../fee-policy/finance-collection-audit.helper';
import {
  applicableLines,
  legacyCohortWhere,
  linesTotal,
  type FrozenFeeLine,
  type PublishedVersion,
} from './finance-obligation-capture.helper';
import {
  checkCharges,
  writeCharge,
  type ChargePlace,
} from './finance-obligation-charge.helper';
import type { FinanceObligationRefusalReason } from './finance-obligation-batch.dto';
import {
  feeRoster,
  withdrawnStillEnrolled,
} from '../../enrolment-read/fee-roster.helper';
import { excludingSuperseded } from '../../enrolment-read/superseded.helper';

type Tx = Prisma.TransactionClient;

export interface IssueContext {
  tenantId: string;
  actorId: string;
  batch: {
    id: string;
    organization_id: string;
    academic_year_id: string;
    term_id: string | null;
    currency: string | null;
    issue_date: Date;
    due_date: Date;
  };
  version: PublishedVersion;
}

type PendingItem = {
  id: string;
  item_intent_id: string;
  student_id: string;
  enrollment_id: string | null;
  source_fee_item_ids: string[];
};

/**
 * The captured enrolment id, legacy row or membership, is still the learner's
 * current one for the batch year, grade and (for a membership) term. Otherwise
 * the reason: a withdrawn membership beside a legacy row that still says
 * enrolled is named as such.
 */
async function enrolmentRefusal(
  tx: Tx,
  ctx: IssueContext,
  item: PendingItem,
): Promise<FinanceObligationRefusalReason | null> {
  const members = await feeRoster(
    tx,
    {
      tenantId: ctx.tenantId,
      organizationId: ctx.batch.organization_id,
      academicYearId: ctx.batch.academic_year_id,
      gradeLevelId: ctx.version.cohortAllGrades
        ? null
        : ctx.version.cohortGradeLevelId,
      termId: ctx.batch.term_id,
    },
    [item.student_id],
  );
  if (members.withdrawn.some((m) => m.learnerId === item.student_id)) {
    const enrolled = await withdrawnStillEnrolled(
      tx,
      legacyCohortWhere(ctx.tenantId, ctx.version, ctx.batch.term_id),
      members.withdrawn,
    );
    return enrolled.has(item.student_id)
      ? 'withdrawn_membership_old_row_enrolled'
      : 'stale_enrollment';
  }
  if (!item.enrollment_id) return 'stale_enrollment';
  if (members.placed.some((m) => m.membershipId === item.enrollment_id)) {
    return null;
  }
  const legacy = await tx.student_enrollments.findFirst({
    where: excludingSuperseded(
      {
        id: item.enrollment_id,
        tenant_id: ctx.tenantId,
        student_id: item.student_id,
        academic_year_id: ctx.batch.academic_year_id,
        status: { in: ENROLLED_STATUSES },
        deleted_at: null,
        ...(ctx.version.cohortAllGrades
          ? {}
          : { grade_level_id: ctx.version.cohortGradeLevelId ?? undefined }),
      },
      members.superseded,
    ),
    select: { id: true },
  });
  return legacy !== null ? null : 'stale_enrollment';
}

/**
 * Per-item refusal reasons, checked in a fixed order. Nothing is defaulted: a
 * missing currency is never a zero amount, a stale enrolment is never
 * replaced by another, and a learner already holding an obligation from any
 * version of this policy for this term is never charged twice
 * (BP-BLUEPRINT-0253-R01-AC-001, features/feature-19 FR-019.a).
 */
async function refusalFor(
  tx: Tx,
  ctx: IssueContext,
  item: PendingItem,
): Promise<FinanceObligationRefusalReason | null> {
  if (!ctx.batch.currency) return 'missing_currency';
  const student = await tx.students.findFirst({
    where: {
      id: item.student_id,
      tenant_id: ctx.tenantId,
      organization_id: ctx.batch.organization_id,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (!student) return 'student_out_of_scope';
  const enrolment = await enrolmentRefusal(tx, ctx, item);
  return enrolment || null;
}

/**
 * What this learner is charged now: the lines that apply, less the year-wide
 * ones an earlier batch already billed. Never a zero invoice: a learner no line
 * applies to, or with nothing left to bill, is visibly refused.
 */
async function chargeFor(tx: Tx, ctx: IssueContext, item: PendingItem) {
  const lines = applicableLines(ctx.version.lines, item.source_fee_item_ids);
  const check = await checkCharges(tx, placeOf(ctx, item), lines);
  if (check.openPolicyBill) return { ...check, refusal: check.refusal };
  // The learner is refused whole until a person records the replacement.
  const refusal: FinanceObligationRefusalReason | null =
    lines.length === 0 ? 'no_applicable_fee' : check.refusal;
  return { ...check, refusal };
}

function placeOf(ctx: IssueContext, item: { student_id: string }): ChargePlace {
  return {
    tenantId: ctx.tenantId,
    organizationId: ctx.batch.organization_id,
    studentId: item.student_id,
    academicYearId: ctx.batch.academic_year_id,
    termId: ctx.batch.term_id,
    policyId: ctx.version.policyId,
  };
}

/**
 * Decide one pending item in its own transaction: refuse it visibly or issue
 * exactly one invoice whose id is the item intent id, so a crash after commit
 * and a resumed run can never create a second invoice. The invoice is
 * `pending` with nothing paid; issuance never marks anything settled
 * (BP-BLUEPRINT-0476-R01-AC-001). The audit fact commits with the effect.
 */
export async function decideBatchItem(
  tx: Tx,
  ctx: IssueContext,
  itemId: string,
): Promise<'issued' | 'refused' | 'already_decided'> {
  await lockFinanceTenantWriter(tx, ctx.tenantId);
  const item = await tx.finance_obligation_batch_items.findFirst({
    where: {
      id: itemId,
      tenant_id: ctx.tenantId,
      organization_id: ctx.batch.organization_id,
      batch_id: ctx.batch.id,
    },
    select: {
      id: true,
      item_intent_id: true,
      student_id: true,
      enrollment_id: true,
      source_fee_item_ids: true,
      outcome: true,
    },
  });
  if (!item || item.outcome !== 'pending') return 'already_decided';
  const decidedAt = new Date();
  const scopeWhere = {
    id: item.id,
    tenant_id: ctx.tenantId,
    organization_id: ctx.batch.organization_id,
    outcome: 'pending',
  };
  const blocked = await refusalFor(tx, ctx, item);
  const charge = blocked ? null : await chargeFor(tx, ctx, item);
  const refusal = blocked ?? charge?.refusal;
  if (!charge || refusal) {
    await claim(tx, scopeWhere, {
      outcome: 'refused',
      refusal_reason: refusal,
      already_billed_lines: charge?.billed ?? [],
      decided_at: decidedAt,
    });
    await audit(tx, ctx, item.id, 'finance.obligation.item.refused');
    return 'refused';
  }
  const currency = ctx.batch.currency as string;
  const lines: FrozenFeeLine[] = charge.due;
  const total = linesTotal(lines);
  const invoice = await writeCharge(tx, placeOf(ctx, item), {
    intentId: item.item_intent_id,
    lines,
    total,
    currency,
    issueDate: ctx.batch.issue_date,
    dueDate: ctx.batch.due_date,
    versionId: ctx.version.id,
    actorId: ctx.actorId,
  });
  await claim(tx, scopeWhere, {
    outcome: 'issued',
    invoice_id: invoice.id,
    already_billed_lines: charge.billed,
    amount: total,
    currency,
    decided_at: decidedAt,
  });
  await audit(tx, ctx, item.id, 'finance.obligation.item.issued');
  return 'issued';
}

async function claim(
  tx: Tx,
  where: Prisma.finance_obligation_batch_itemsWhereInput,
  data: Prisma.finance_obligation_batch_itemsUncheckedUpdateManyInput,
) {
  const claimed = await tx.finance_obligation_batch_items.updateMany({
    where,
    data: { ...data, updated_at: new Date() },
  });
  if (claimed.count !== 1) {
    throw new ConflictException(
      'This obligation item was decided concurrently',
    );
  }
}

function audit(tx: Tx, ctx: IssueContext, resourceId: string, action: string) {
  return writeFinanceCollectionAudit(tx, {
    tenantId: ctx.tenantId,
    actorId: ctx.actorId,
    resourceType: 'FinanceObligationBatchItem',
    resourceId,
    action,
  });
}
