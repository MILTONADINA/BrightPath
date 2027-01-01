/** What staff see of a receipt: its state and references, never a person. */
import type { Prisma } from '@prisma/client';
import { leafWhere } from '../alumni-outcomes-scope.helper';
import type { AlumniOutcomesContext } from '../alumni-outcomes-scope.helper';
import { refused } from './act-guard.helper';

type Row = Prisma.alumni_evidence_receiptsGetPayload<object>;

export async function receiptViews(
  db: Prisma.TransactionClient,
  ctx: AlumniOutcomesContext,
  rows: readonly Row[],
) {
  const ids = rows.map((row) => row.id);
  const take = ids.length || 1;
  const [definitions, verified, submitted, published] = await Promise.all([
    db.alumni_metric_definitions.findMany({
      where: {
        ...leafWhere(ctx),
        id: { in: rows.map((row) => row.definition_id) },
      },
      select: { id: true, name: true },
      take,
    }),
    db.alumni_evidence_receipt_verifications.findMany({
      where: { ...leafWhere(ctx), receipt_id: { in: ids } },
      take,
    }),
    db.alumni_evidence_submissions.findMany({
      where: { ...leafWhere(ctx), id: { in: ids } },
      select: { id: true, submitted_by: true },
      take,
    }),
    db.alumni_evidence_publications.findMany({
      where: { ...leafWhere(ctx), submission_id: { in: ids } },
      select: { submission_id: true, state: true },
      take,
    }),
  ]);
  return rows.map((row) => {
    const publication = published.find((p) => p.submission_id === row.id);
    const submission = submitted.find((s) => s.id === row.id);
    const check = verified.find((v) => v.receipt_id === row.id);
    return {
      id: row.id,
      organization_id: row.organization_id,
      family: row.family,
      measure_name:
        definitions.find((d) => d.id === row.definition_id)?.name ?? '',
      reason_code: row.reason_code,
      snapshot_at: row.snapshot_at,
      data_digest: row.data_digest,
      status: publication
        ? 'PUBLISHED'
        : submission
          ? 'SUBMITTED'
          : check
            ? 'VERIFIED'
            : 'ENTERED',
      publication_state: publication?.state ?? null,
      entered_by: row.entered_by,
      verified_by: check?.verified_by ?? null,
    };
  });
}

export async function receiptView(
  db: Prisma.TransactionClient,
  ctx: AlumniOutcomesContext,
  id: string,
) {
  const row = await db.alumni_evidence_receipts.findFirst({
    where: { ...leafWhere(ctx), id },
  });
  if (!row) refused('ALUMNI.EVIDENCE.UNAVAILABLE', 'No such receipt here.');
  const [view] = await receiptViews(db, ctx, [row]);
  return view;
}
