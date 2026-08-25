import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

/**
 * Approval is recorded as a PREFIX on supervisor_comments — never as a
 * REPLACEMENT of it, and never over a snapshot that has since moved.
 *
 * `attachment_logbooks` has NO approved_by / approved_at / status column
 * (schema.prisma model attachment_logbooks: id, tenant_id, attachment_id,
 * entry_date, week_number, hours_worked, activities_description,
 * skills_learned, supervisor_signature_url, supervisor_comments, uploaded_at,
 * created_at, updated_at). Both existing readers of "approved" therefore derive
 * it from this one free-text column:
 *   - tvet-stats.service.ts getPendingLogbooksCount: supervisor_comments null
 *   - portal AttachmentLogbooks.tsx isEntryApproved:
 *     supervisor_comments.startsWith('Approved by')
 * The stamp is prepended and the prose kept below it, which satisfies BOTH
 * readers (non-null + startsWith) while losing nothing.
 *
 * INV-CONC-001 — only the database may serialize. Prepending is a
 * read-modify-write of free text: the row is read, a new whole-column value is
 * built from that snapshot, and written back. The concurrent writer is real —
 * `updateLogbookEntry` writes `supervisor_comments` for any non-student caller
 * — so a supervisor saving their written assessment while an approver clicks
 * Approve had that assessment overwritten by stamp + STALE prose, with no copy
 * anywhere. The write is therefore a compare-and-set: the UPDATE only matches
 * while `supervisor_comments` still holds the value that was read. Prisma
 * raises P2025 when it does not, and we re-read and rebuild once (so the
 * approval lands on the NEW prose); a second miss is reported as 409 rather
 * than guessed at.
 *
 * OWNER-GATED FOLLOW-UP (migration deliberately NOT invented here): add
 * `approved_by uuid` + `approved_at timestamptz` to attachment_logbooks
 * (mirroring industry_attachments.approved_by / approval_date), then move the
 * stats count and the portal's isEntryApproved onto those columns and stop
 * overloading supervisor_comments entirely.
 */

/** One re-read after a lost compare-and-set; then fail closed. */
const MAX_APPROVAL_ATTEMPTS = 2;

/** Prisma's "no row matched the where" — here, the CAS lost. */
function isCompareAndSetMiss(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === 'P2025';
}

export async function approveLogbookEntryWithCas(
  prisma: PrismaService,
  id: string,
  approverId: string,
  tenantId: string,
  organizationWhere: Prisma.attachment_logbooksWhereInput = {},
) {
  if (!tenantId) throw new ForbiddenException('Tenant context required');
  const scopedUpdateWhere =
    Object.keys(organizationWhere).length > 0
      ? { AND: [organizationWhere] }
      : {};
  const stamp = `Approved by ${approverId}`;
  for (let attempt = 1; attempt <= MAX_APPROVAL_ATTEMPTS; attempt++) {
    const existing = await prisma.attachment_logbooks.findFirst({
      where: { id, tenant_id: tenantId, ...organizationWhere },
    });
    if (!existing) throw new NotFoundException('Logbook entry not found');
    const prior = existing.supervisor_comments ?? '';
    if (prior.startsWith(stamp)) return existing; // already approved: no-op
    try {
      return await prisma.attachment_logbooks.update({
        // Compare-and-set: `supervisor_comments` must still be what we read.
        // `null` here is `IS NULL`, which is exactly the unapproved state.
        where: {
          id,
          tenant_id: tenantId,
          ...scopedUpdateWhere,
          supervisor_comments: existing.supervisor_comments,
        },
        data: {
          supervisor_comments: prior.trim() ? `${stamp}\n\n${prior}` : stamp,
          updated_at: new Date(),
        },
      });
    } catch (error) {
      if (!isCompareAndSetMiss(error)) throw error;
    }
  }
  throw new ConflictException(
    'Logbook entry was edited while it was being approved; re-read the entry and approve again',
  );
}
