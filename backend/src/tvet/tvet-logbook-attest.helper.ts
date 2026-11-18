import { createHash } from 'crypto';
import { Prisma } from '@prisma/client';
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
import { assertEntryAttestable } from './tvet-logbook-hold.helper';
import { replayOrIntentConflict } from './tvet-placement-intent.helper';
import { currentSupervisorAssignment } from './tvet-placement-supervisor.helper';
import { logPlacementDenial } from './tvet-placement-conflict.helper';
import { assertAttestationMinimumEvidence } from './tvet-logbook-attest-evidence.helper';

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
function logbookEntryDigest(entry: LogbookAttestableContent): string {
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

const ENTRY_SELECT = {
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
    select: {
      status: true,
      students: { select: { organization_id: true } },
    },
  },
} as const;

type AttestArgs = {
  entryId: string;
  tenantId: string;
  ctx: AttachmentOwnershipContext;
  input: AttestLogbookEntryDto;
};

async function loadEntry(prisma: PrismaService, args: AttestArgs) {
  const { entryId, tenantId, ctx } = args;
  const scope = ctx.organizationScope
    ? attachmentOrganizationWhere(ctx.organizationScope)
    : {};
  const entry = await prisma.attachment_logbooks.findFirst({
    where: { id: entryId, tenant_id: tenantId, industry_attachments: scope },
    select: ENTRY_SELECT,
  });
  if (!entry) throw new NotFoundException('Logbook entry not found');
  return entry;
}

/**
 * Shared tail of both attest routes. A stored attestation for the same intent
 * is the replay only when it is the same signer and version; a stale version,
 * a corrected entry, a suspended placement, a disputed version or a version
 * below the started plan's minimum conclusive evidence is refused
 * before any write; the same signer on the same version returns the stored row.
 * The row and its audit commit together.
 */
async function recordAttestation(
  prisma: PrismaService,
  audit: AuditService,
  args: AttestArgs & {
    entry: Awaited<ReturnType<typeof loadEntry>>;
    kind: 'learner' | 'supervisor';
    snapshot: Record<string, unknown>;
  },
) {
  const { entryId, tenantId, ctx, input, entry, kind } = args;
  const replay = await prisma.placement_log_attestations.findFirst({
    where: {
      tenant_id: tenantId,
      logbook_id: entryId,
      intent_id: input.intent_id,
    },
  });
  if (replay) {
    return replayOrIntentConflict(
      replay,
      replay.signer_id === ctx.userId &&
        replay.kind === kind &&
        replay.entry_version === input.entry_version,
    );
  }
  if (entry.entry_version !== input.entry_version) {
    throw new DomainException(
      ErrorCode.PLACEMENT_ENTRY_VERSION_STALE,
      'The log entry changed since the version was read',
      { currentVersion: entry.entry_version },
    );
  }
  await assertEntryAttestable(prisma, {
    tenantId,
    logbookId: entryId,
    entryVersion: entry.entry_version,
    placementStatus: entry.industry_attachments.status,
    operation: `placement.attest.${kind}`,
  });
  const signerKey = {
    tenant_id: tenantId,
    logbook_id: entryId,
    entry_version: entry.entry_version,
    signer_id: ctx.userId,
    kind,
  };
  const existing = await prisma.placement_log_attestations.findFirst({
    where: signerKey,
  });
  if (existing) return existing;
  await assertAttestationMinimumEvidence(prisma, {
    tenantId,
    organizationId: entry.industry_attachments.students.organization_id,
    organizationScope: ctx.organizationScope,
    placementId: entry.attachment_id,
    logbookId: entryId,
    entryVersion: entry.entry_version,
    operation: `placement.attest.${kind}`,
  });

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
          kind,
          signer_authority_snapshot: args.snapshot as Prisma.InputJsonValue,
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
            kind,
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

/**
 * FR-007: a learner attests one exact entry version. The attestation records
 * the server-computed digest, the signer's authority snapshot and the server
 * time. Only the placement's own learner may attest.
 */
export async function attestLogbookEntry(
  prisma: PrismaService,
  audit: AuditService,
  args: AttestArgs,
) {
  const entry = await loadEntry(prisma, args);
  if (!isStudentOnlyCaller(args.ctx.userRoles)) {
    throw new ForbiddenException(
      'Only the learner of this placement can attest their own entry',
    );
  }
  await assertAttachmentOwnedBySelf(prisma, args.ctx, entry.attachment_id);
  return recordAttestation(prisma, audit, {
    ...args,
    entry,
    kind: 'learner',
    snapshot: { roles: args.ctx.userRoles, basis: 'learner_of_placement' },
  });
}

/**
 * FR-007/FR-009: the plan's CURRENT staff supervisor attests one exact entry
 * version. Authority is the un-ended supervisor assignment at attestation
 * time: a replaced supervisor, an external contact (no login in release 1) or
 * any other staff member is refused with PLACEMENT.SUPERVISOR.NOT_CURRENT and
 * nothing is written. The assignment is recorded in the authority snapshot.
 */
export async function attestLogbookEntryAsSupervisor(
  prisma: PrismaService,
  audit: AuditService,
  args: AttestArgs,
) {
  const entry = await loadEntry(prisma, args);
  const assignment = await currentSupervisorAssignment(
    prisma,
    args.tenantId,
    entry.attachment_id,
  );
  if (
    !assignment ||
    assignment.kind !== 'staff' ||
    assignment.staff_user_id !== args.ctx.userId
  ) {
    logPlacementDenial(
      'placement.attest.supervisor',
      ErrorCode.PLACEMENT_SUPERVISOR_NOT_CURRENT,
    );
    throw new DomainException(
      ErrorCode.PLACEMENT_SUPERVISOR_NOT_CURRENT,
      'The caller is not the current supervisor of record for this placement',
    );
  }
  return recordAttestation(prisma, audit, {
    ...args,
    entry,
    kind: 'supervisor',
    snapshot: {
      roles: args.ctx.userRoles,
      basis: 'current_staff_supervisor_assignment',
      assignment_id: assignment.id,
      assignment_valid_from: assignment.valid_from.toISOString(),
    },
  });
}
