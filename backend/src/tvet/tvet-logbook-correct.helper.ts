import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { CorrectLogbookEntryDto } from './dto/logbook-evidence.dto';
import { AttachmentOwnershipContext } from './tvet-attachments.helpers';
import { loadLearnerLogEntry } from './tvet-logbook-evidence.helper';

/**
 * FR-008: a learner's correction appends a superseding entry; the corrected
 * entry and its attestations are never overwritten. One successor per entry
 * (DB unique index). A retried intent returns the stored successor; a second,
 * different correction of an already-superseded entry is refused with
 * PLACEMENT.ENTRY.SUPERSEDED. The successor is a new, unattested version.
 */
export async function correctLogbookEntry(
  prisma: PrismaService,
  audit: AuditService,
  args: {
    entryId: string;
    ctx: AttachmentOwnershipContext;
    input: CorrectLogbookEntryDto;
  },
) {
  const { entryId, ctx, input } = args;
  const tenantId = ctx.tenantId;
  const entry = await loadLearnerLogEntry(prisma, ctx, entryId);
  const successorWhere = { tenant_id: tenantId, supersedes_id: entryId };
  const existing = entry.superseding_entries.length
    ? await prisma.attachment_logbooks.findFirst({ where: successorWhere })
    : null;
  if (existing) {
    if (existing.correction_intent_id === input.intent_id) return existing;
    throw new DomainException(
      ErrorCode.PLACEMENT_ENTRY_SUPERSEDED,
      'This log entry has already been superseded',
    );
  }
  if (entry.entry_version !== input.entry_version) {
    throw new DomainException(
      ErrorCode.PLACEMENT_ENTRY_VERSION_STALE,
      'The log entry changed since the version was read',
      { currentVersion: entry.entry_version },
    );
  }

  const data = {
    tenant_id: tenantId,
    attachment_id: entry.attachment_id,
    entry_date: new Date(input.entry_date),
    activities_description: input.activities_description,
    skills_learned: input.skills_learned,
    hours_worked: input.hours_worked,
    week_number: input.week_number,
    supersedes_id: entryId,
    correction_intent_id: input.intent_id,
  };
  try {
    return await prisma.$transaction(async (tx) => {
      const row = await tx.attachment_logbooks.create({ data });
      await audit.logAwait(
        {
          tenantId,
          userId: ctx.userId,
          action: 'CREATE',
          resourceType: 'attachment_logbook_correction',
          resourceId: row.id,
          changes: {
            supersedes_id: entryId,
            superseded_entry_version: entry.entry_version,
            intent_id: input.intent_id,
          },
        },
        { tx },
      );
      return row;
    });
  } catch (err) {
    // A concurrent retry of the same intent may have committed first.
    const prior = await prisma.attachment_logbooks.findFirst({
      where: successorWhere,
    });
    if (prior && prior.correction_intent_id === input.intent_id) return prior;
    if (prior) {
      throw new DomainException(
        ErrorCode.PLACEMENT_ENTRY_SUPERSEDED,
        'This log entry has already been superseded',
      );
    }
    throw err;
  }
}
