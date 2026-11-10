import { createHash } from 'crypto';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { AttestLogbookEntryDto } from './dto/logbook-attest.dto';
import {
  assertAttachmentOwnedBySelf,
  AttachmentOwnershipContext,
  isStudentOnlyCaller,
} from './tvet-attachments.helpers';
import { attachmentOrganizationWhere } from './tvet-organization-scope.helper';

/** The entry content an attestation covers (the fields that bump entry_version). */
export interface LogbookAttestableContent {
  entry_date: Date;
  week_number: number | null;
  hours_worked: number | null;
  activities_description: string;
  skills_learned: string | null;
  supervisor_comments: string | null;
  supervisor_signature_url: string | null;
}

/** SHA-256 over the canonical content of one entry version (feature-92 FR-007). */
export function logbookEntryDigest(entry: LogbookAttestableContent): string {
  const canonical = JSON.stringify([
    entry.entry_date.toISOString().slice(0, 10),
    entry.week_number,
    entry.hours_worked,
    entry.activities_description,
    entry.skills_learned,
    entry.supervisor_comments,
    entry.supervisor_signature_url,
  ]);
  return createHash('sha256').update(canonical).digest('hex');
}

/**
 * FR-007: a learner attests one exact entry version. The attestation records
 * the server-computed digest, the signer's authority snapshot and the server
 * time. A stale version is refused with PLACEMENT.ENTRY_VERSION.STALE and
 * changes nothing; a retried intent or the same signer on the same version
 * returns the stored attestation. Only the placement's own learner may attest.
 */
export async function attestLogbookEntry(
  prisma: PrismaService,
  audit: AuditService,
  args: {
    entryId: string;
    tenantId: string;
    ctx: AttachmentOwnershipContext;
    input: AttestLogbookEntryDto;
  },
) {
  const { entryId, tenantId, ctx, input } = args;
  const scope = ctx.organizationScope
    ? attachmentOrganizationWhere(ctx.organizationScope)
    : {};
  const entry = await prisma.attachment_logbooks.findFirst({
    where: { id: entryId, tenant_id: tenantId, industry_attachments: scope },
    select: {
      attachment_id: true,
      entry_version: true,
      entry_date: true,
      week_number: true,
      hours_worked: true,
      activities_description: true,
      skills_learned: true,
      supervisor_comments: true,
      supervisor_signature_url: true,
      industry_attachments: {
        select: { students: { select: { organization_id: true } } },
      },
    },
  });
  if (!entry) throw new NotFoundException('Logbook entry not found');
  if (!isStudentOnlyCaller(ctx.userRoles)) {
    throw new ForbiddenException(
      'Only the learner of this placement can attest their own entry',
    );
  }
  await assertAttachmentOwnedBySelf(prisma, ctx, entry.attachment_id);
  // Replay only after the caller is shown to own the entry: a stored attestation
  // for another learner's intent is never returned.
  const replay = await prisma.placement_log_attestations.findFirst({
    where: {
      tenant_id: tenantId,
      logbook_id: entryId,
      intent_id: input.intent_id,
    },
  });
  if (replay) return replay;

  if (entry.entry_version !== input.entry_version) {
    throw new DomainException(
      ErrorCode.PLACEMENT_ENTRY_VERSION_STALE,
      'The log entry changed since the version was read',
      { currentVersion: entry.entry_version },
    );
  }
  const signerKey = {
    tenant_id: tenantId,
    logbook_id: entryId,
    entry_version: entry.entry_version,
    signer_id: ctx.userId,
    kind: 'learner',
  };
  const existing = await prisma.placement_log_attestations.findFirst({
    where: signerKey,
  });
  if (existing) return existing;

  try {
    return await prisma.$transaction(async (tx) => {
      const row = await tx.placement_log_attestations.create({
        data: {
          tenant_id: tenantId,
          organization_id: entry.industry_attachments.students.organization_id,
          logbook_id: entryId,
          entry_version: entry.entry_version,
          content_digest: logbookEntryDigest(entry),
          signer_id: ctx.userId,
          kind: 'learner',
          signer_authority_snapshot: {
            roles: ctx.userRoles,
            basis: 'learner_of_placement',
          },
          signature: input.signature,
          intent_id: input.intent_id,
        },
      });
      await audit.logAwait(
        {
          tenantId,
          userId: ctx.userId,
          action: 'CREATE',
          resourceType: 'placement_log_attestation',
          resourceId: row.id,
          changes: {
            logbook_id: entryId,
            entry_version: entry.entry_version,
            kind: 'learner',
            intent_id: input.intent_id,
          },
        },
        { tx },
      );
      return row;
    });
  } catch (err) {
    // A concurrent retry of the same intent or signer may have committed first.
    const prior = await prisma.placement_log_attestations.findFirst({
      where: signerKey,
    });
    if (prior) return prior;
    throw err;
  }
}
