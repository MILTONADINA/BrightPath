import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { AttachLogbookEvidenceDto } from './dto/logbook-evidence.dto';
import {
  assertAttachmentOwnedBySelf,
  AttachmentOwnershipContext,
  isStudentOnlyCaller,
} from './tvet-attachments.helpers';
import { attachmentOrganizationWhere } from './tvet-organization-scope.helper';

/**
 * Loads one log entry the caller may act on as the placement's learner
 * (feature-92 FR-008). Tenant and organization-scope predicates are explicit
 * (service_role bypasses RLS); a non-learner is refused; the entry must belong
 * to the caller's own placement.
 */
export async function loadLearnerLogEntry(
  prisma: PrismaService,
  ctx: AttachmentOwnershipContext,
  entryId: string,
) {
  const scope = ctx.organizationScope
    ? attachmentOrganizationWhere(ctx.organizationScope)
    : {};
  const entry = await prisma.attachment_logbooks.findFirst({
    where: {
      id: entryId,
      tenant_id: ctx.tenantId,
      industry_attachments: scope,
    },
    select: {
      id: true,
      attachment_id: true,
      entry_version: true,
      entry_date: true,
      week_number: true,
      hours_worked: true,
      activities_description: true,
      skills_learned: true,
      superseding_entries: { select: { id: true }, take: 1 },
      industry_attachments: {
        select: { students: { select: { organization_id: true } } },
      },
    },
  });
  if (!entry) throw new NotFoundException('Logbook entry not found');
  if (!isStudentOnlyCaller(ctx.userRoles)) {
    throw new ForbiddenException(
      'Only the learner of this placement can act on their own entry',
    );
  }
  await assertAttachmentOwnedBySelf(prisma, ctx, entry.attachment_id);
  return entry;
}

/**
 * FR-008: attach a timestamped photo or document to one exact entry version.
 * The item is stored `quarantined`: an attachment is a claim, never proof, and
 * it changes no attestation. The storage path must be issued to this learner
 * by an unexpired upload intent. A retried intent returns the stored item.
 */
export async function attachLogbookEvidence(
  prisma: PrismaService,
  audit: AuditService,
  args: {
    entryId: string;
    ctx: AttachmentOwnershipContext;
    input: AttachLogbookEvidenceDto;
  },
) {
  const { entryId, ctx, input } = args;
  const tenantId = ctx.tenantId;
  const entry = await loadLearnerLogEntry(prisma, ctx, entryId);
  const replay = await prisma.placement_log_evidence.findFirst({
    where: {
      tenant_id: tenantId,
      logbook_id: entryId,
      intent_id: input.intent_id,
    },
  });
  if (replay) return replay;
  if (entry.superseding_entries.length > 0) {
    throw new DomainException(
      ErrorCode.PLACEMENT_ENTRY_SUPERSEDED,
      'This log entry has been superseded; attach evidence to the current entry',
    );
  }
  if (entry.entry_version !== input.entry_version) {
    throw new DomainException(
      ErrorCode.PLACEMENT_ENTRY_VERSION_STALE,
      'The log entry changed since the version was read',
      { currentVersion: entry.entry_version },
    );
  }
  const intent = await prisma.file_upload_intents.findFirst({
    where: {
      tenant_id: tenantId,
      path: input.storage_path,
      requested_by: ctx.userId,
      expires_at: { gt: new Date() },
    },
    select: { id: true },
  });
  if (!intent) throw new NotFoundException('Upload intent not found');

  const organizationId = entry.industry_attachments.students.organization_id;
  try {
    return await prisma.$transaction(async (tx) => {
      const row = await tx.placement_log_evidence.create({
        data: {
          tenant_id: tenantId,
          organization_id: organizationId,
          logbook_id: entryId,
          entry_version: entry.entry_version,
          purpose: input.purpose,
          storage_path: input.storage_path,
          scan_state: 'quarantined',
          attached_by: ctx.userId,
          intent_id: input.intent_id,
        },
      });
      await audit.logAwait(
        {
          tenantId,
          userId: ctx.userId,
          action: 'CREATE',
          resourceType: 'placement_log_evidence',
          resourceId: row.id,
          changes: {
            logbook_id: entryId,
            entry_version: entry.entry_version,
            purpose: input.purpose,
            scan_state: 'quarantined',
            intent_id: input.intent_id,
          },
        },
        { tx },
      );
      return row;
    });
  } catch (err) {
    // A concurrent retry of the same intent may have committed first.
    const prior = await prisma.placement_log_evidence.findFirst({
      where: {
        tenant_id: tenantId,
        logbook_id: entryId,
        intent_id: input.intent_id,
      },
    });
    if (prior) return prior;
    throw err;
  }
}
