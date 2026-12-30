/** J177-J179: submissions waiting for a second person to publish them. */
import type { Prisma } from '@prisma/client';
import type { AlumniOutcomesContext } from '../alumni-outcomes-scope.helper';
import type { EvidenceFamily } from './evidence-contract';

interface PendingRow {
  id: string;
  subject_key: string;
  reason: string;
  policy_version_ref: string;
  snapshot_at: Date;
  expires_at: Date;
  submitted_by: string;
}

/** One keyset page by submission id, at most 100. */
export async function pendingEvidence(
  db: Prisma.TransactionClient,
  ctx: AlumniOutcomesContext,
  family: EvidenceFamily,
  { limit = 25, after }: { limit?: number; after?: string },
  now: Date,
) {
  const size = Math.min(limit, 100);
  const cursor = after ?? null;
  const rows = await db.$queryRaw<PendingRow[]>`
    SELECT s.id, s.subject_key, s.reason, s.policy_version_ref,
           s.snapshot_at, s.expires_at, s.submitted_by
    FROM alumni_evidence_submissions s
    WHERE s.tenant_id = ${ctx.tenantId}::uuid
      AND s.organization_id = ${ctx.organizationId}::uuid
      AND s.family = ${family}
      AND s.expires_at > ${now}
      AND (${cursor}::uuid IS NULL OR s.id > ${cursor}::uuid)
      AND NOT EXISTS (
        SELECT 1 FROM alumni_evidence_publications p
        WHERE p.tenant_id = s.tenant_id
          AND p.organization_id = s.organization_id
          AND p.submission_id = s.id)
    ORDER BY s.id
    LIMIT ${size + 1}`;
  const page = rows.slice(0, size);
  return {
    data: page.map(({ id, submitted_by, ...row }) => ({
      submission_id: id,
      ...row,
      submitted_by_me: submitted_by === ctx.actorId,
    })),
    pagination: 'LIVE_KEYSET' as const,
    next_cursor: rows.length > size ? page[page.length - 1].id : null,
  };
}
