import { createHash } from 'crypto';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  TvetPlacementLogSyncEntryDto,
  TvetPlacementLogSyncResultDto,
} from './dto/logbook-sync.dto';
import {
  assertAttachmentOwnedBySelf,
  AttachmentOwnershipContext,
  isStudentOnlyCaller,
} from './tvet-attachments.helpers';
import { attachmentOrganizationWhere } from './tvet-organization-scope.helper';
import { logPlacementDenial } from './tvet-placement-conflict.helper';

/** The learner-authored content a sync commits (the fields an attestation covers). */
export interface PlacementLogSyncContent {
  entry_date: string;
  week_number: number | null;
  hours_worked: number | null;
  activities_description: string;
  skills_learned: string | null;
}

export function syncContentOf(
  input: TvetPlacementLogSyncEntryDto,
): PlacementLogSyncContent {
  return {
    entry_date: new Date(input.entry_date).toISOString().slice(0, 10),
    week_number: input.week_number ?? null,
    hours_worked: input.hours_worked ?? null,
    activities_description: input.activities_description,
    skills_learned: input.skills_learned ?? null,
  };
}

/**
 * Canonical form of one entry version. Same field order as the attestation
 * digest (tvet-logbook-attest.helper), with the supervisor-only fields null
 * because a learner sync never carries them; so a freshly synced entry's
 * digest equals the digest an attestation of version 1 records.
 */
export function canonicalSyncContent(c: PlacementLogSyncContent): string {
  return JSON.stringify([
    c.entry_date,
    c.week_number,
    c.hours_worked,
    c.activities_description,
    c.skills_learned,
    null,
    null,
  ]);
}

/** SHA-256 hex over the canonical content, computed by the server only. */
export function placementLogSyncDigest(c: PlacementLogSyncContent): string {
  return createHash('sha256').update(canonicalSyncContent(c)).digest('hex');
}

export interface LearnerSyncPlacement {
  id: string;
  organizationId: string;
  status: string;
}

/**
 * Loads the caller's OWN placement under explicit tenant and leaf-school
 * predicates (service_role bypasses RLS). A missing organization scope fails
 * closed; a placement outside the scope answers the generic not-found; a
 * non-learner or another learner's placement is refused.
 */
export async function loadLearnerSyncPlacement(
  prisma: PrismaService,
  ctx: AttachmentOwnershipContext,
  attachmentId: string,
): Promise<LearnerSyncPlacement> {
  if (!ctx.organizationScope) {
    logPlacementDenial('placement.log.sync', 'ORGANIZATION_SCOPE_MISSING');
    throw new ForbiddenException('School scope required');
  }
  const placement = await prisma.industry_attachments.findFirst({
    where: {
      id: attachmentId,
      tenant_id: ctx.tenantId,
      ...attachmentOrganizationWhere(ctx.organizationScope),
    },
    select: {
      id: true,
      status: true,
      students: { select: { organization_id: true } },
    },
  });
  if (!placement) throw new NotFoundException('Attachment not found');
  if (!isStudentOnlyCaller(ctx.userRoles)) {
    logPlacementDenial('placement.log.sync', 'NOT_LEARNER');
    throw new ForbiddenException(
      'Only the learner of this placement can sync their own entries',
    );
  }
  await assertAttachmentOwnedBySelf(prisma, ctx, attachmentId);
  return {
    id: placement.id,
    organizationId: placement.students.organization_id,
    status: placement.status,
  };
}

/** FR-008/FR-014: attachments stay refused while OWNER-FILE-001 disables BP-FILE-*. */
export function assertNoAttachmentIntake(
  input: TvetPlacementLogSyncEntryDto,
): void {
  if ((input.attachment_refs ?? []).length === 0) return;
  logPlacementDenial(
    'placement.log.sync',
    ErrorCode.PLACEMENT_ATTACHMENT_INTAKE_DISABLED,
  );
  throw new DomainException(
    ErrorCode.PLACEMENT_ATTACHMENT_INTAKE_DISABLED,
    'Attachment intake is disabled; submit the entry without attachments',
    { decision: 'OWNER-FILE-001' },
  );
}

export interface StoredSyncRecord {
  client_entry_id: string;
  device_id: string;
  device_seq: bigint;
  origin: string;
  content_digest: string;
  server_received_at: Date;
  client_authored_at: Date | null;
  logbook_id: string;
  entry_version: number;
  intent_id: string;
}

/** Shapes a stored record as the sync response; never claims verification. */
export function syncResult(
  record: StoredSyncRecord,
  outcome: 'created' | 'duplicate',
  current: { entry_version: number; superseded: boolean },
): TvetPlacementLogSyncResultDto {
  return {
    outcome,
    sync: {
      client_entry_id: record.client_entry_id,
      device_id: record.device_id,
      device_seq: Number(record.device_seq),
      origin: record.origin as 'online' | 'offline',
      content_digest: record.content_digest,
      server_received_at: record.server_received_at.toISOString(),
      client_authored_at: record.client_authored_at
        ? record.client_authored_at.toISOString()
        : null,
      logbook_id: record.logbook_id,
      entry_version: record.entry_version,
    },
    current_entry_version: current.entry_version,
    superseded: current.superseded,
    claim_status: 'claimed',
    verification: 'unverified_claim',
  };
}
