/**
 * INV-AUTHZ-613: submit and publish run as receipt acts. Publication is never by
 * an author of the receipt or of its measure, only of the newest receipt, and
 * only at the digest the approver reviewed.
 */
import type { Prisma } from '@prisma/client';
import type { RoleScopedRequest } from '../../auth/roles.guard';
import { leafWhere } from '../alumni-outcomes-scope.helper';
import type { AlumniOutcomesContext } from '../alumni-outcomes-scope.helper';
import type { EvidenceFamily } from '../governed-evidence/evidence-contract';
import { EvidenceApprovalRefusal } from '../governed-evidence/evidence-guard';
import { assertJourneyPublishable } from './journey-record-evidence.helper';
import { actOnce, actRequest, refused } from './act-guard.helper';

/** How a lifecycle step is run inside the transaction that writes it. */
export type StepRunner = <T extends object>(
  tx: Prisma.TransactionClient,
  run: () => Promise<T>,
) => Promise<T>;

export function submitRunner(
  req: RoleScopedRequest,
  ctx: AlumniOutcomesContext,
  family: EvidenceFamily,
  dto: { intent_id: string; receipt_id: string },
): StepRunner {
  const request = actRequest(req, ctx, 'SUBMIT', dto.intent_id, {
    family,
    receipt: dto.receipt_id,
  });
  return (tx, run) =>
    actOnce(
      tx,
      request,
      async () => ({ resultId: dto.receipt_id, value: await run() }),
      run,
    );
}

export function publishRunner(
  req: RoleScopedRequest,
  ctx: AlumniOutcomesContext,
  family: EvidenceFamily,
  receiptId: string,
  dto: { intent_id: string; reviewed_digest: string },
): StepRunner {
  const request = actRequest(req, ctx, 'PUBLISH', dto.intent_id, {
    family,
    receipt: receiptId,
    reviewed: dto.reviewed_digest,
  });
  return (tx, run) =>
    actOnce(
      tx,
      request,
      async () => {
        await assertPublishable(tx, ctx, family, receiptId, dto);
        return { resultId: receiptId, value: await run() };
      },
      run,
    );
}

async function assertPublishable(
  tx: Prisma.TransactionClient,
  ctx: AlumniOutcomesContext,
  family: EvidenceFamily,
  receiptId: string,
  { reviewed_digest }: { reviewed_digest: string },
): Promise<void> {
  if (family === 'JOURNEY') {
    return assertJourneyPublishable(tx, ctx, receiptId, reviewed_digest);
  }
  const row = await tx.alumni_evidence_receipts.findFirst({
    where: { ...leafWhere(ctx), id: receiptId, family },
  });
  // No receipt here: the step itself answers that it is unavailable.
  if (!row) return;
  const definition = await tx.alumni_metric_definitions.findFirst({
    where: { ...leafWhere(ctx), id: row.definition_id },
    select: { created_by: true },
  });
  if (
    row.entered_by === ctx.actorId ||
    definition?.created_by === ctx.actorId
  ) {
    throw new EvidenceApprovalRefusal(
      'ALUMNI.EVIDENCE.SELF_APPROVAL_REFUSED',
      ctx,
      family,
    );
  }
  const newest = await tx.alumni_evidence_receipts.findFirst({
    where: {
      ...leafWhere(ctx),
      family,
      ...(family === 'METRIC_VALUES' && { definition_id: row.definition_id }),
    },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    select: { id: true },
  });
  if (newest?.id !== row.id || reviewed_digest !== row.data_digest) {
    refused(
      'ALUMNI.EVIDENCE.SOURCE_CHANGED',
      'A newer or different receipt exists. Review it again.',
    );
  }
}
