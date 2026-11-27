import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { ApproveAttachmentDto } from './dto/approve-attachment.dto';
import { replayOrIntentConflict } from './tvet-placement-intent.helper';

/** The stored decision fields a retried approval body must reproduce. */
type StoredApproval = {
  actor_id: string;
  base_version: number;
  reason: string;
  evidence_versions: unknown;
};

/** A placement approval stored under (tenant, placement, intent). */
export function findApprovalByIntent(
  prisma: PrismaService,
  tenantId: string,
  placementId: string,
  intentId: string,
) {
  return prisma.placement_approvals.findFirst({
    where: {
      tenant_id: tenantId,
      placement_id: placementId,
      intent_id: intentId,
    },
  });
}

/**
 * Re-read the placement with the PII clamp the transition route always used.
 * The read carries the tenant and the caller's school predicate; a decision
 * whose placement is outside the caller's scope is not disclosed.
 */
export async function withPlacement<T>(
  prisma: PrismaService,
  approval: T,
  id: string,
  tenantId: string,
  organizationWhere: Record<string, unknown>,
) {
  const attachment = await prisma.industry_attachments.findFirst({
    where: { id, tenant_id: tenantId, ...organizationWhere },
    include: {
      // PII clamp: TEACHER reaches this route; identity fields only.
      students: { select: STUDENT_IDENTITY_SELECT },
      attachment_logbooks: { orderBy: { entry_date: 'desc' } },
    },
  });
  if (!attachment) throw new NotFoundException('Attachment not found');
  return { approval, attachment };
}

function asVersionMap(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** Exact key-and-value equality of two evidence version snapshots. */
function sameVersionMaps(
  reviewed: Record<string, unknown>,
  stored: Record<string, unknown>,
): boolean {
  const a = Object.keys(reviewed).sort();
  const b = Object.keys(stored).sort();
  return (
    a.length === b.length &&
    a.every((key, i) => key === b[i] && reviewed[key] === stored[key])
  );
}

/**
 * FR-004 / US-92.2: a retried approval is the same request only when the
 * approver, base version, reason and (when the retry carries one) the reviewed
 * evidence binding all equal the stored decision. The stored decision's
 * evidence_versions is the snapshot the gate accepted, so an identical original
 * body that supplied a snapshot reproduces it exactly.
 */
export function sameApprovalRequest(
  stored: StoredApproval,
  approverId: string,
  input: ApproveAttachmentDto,
): boolean {
  if (stored.actor_id !== approverId) return false;
  if (stored.base_version !== input.base_version) return false;
  if (stored.reason !== input.reason) return false;
  if (input.evidence_versions === undefined) return true;
  return sameVersionMaps(
    asVersionMap(input.evidence_versions),
    asVersionMap(stored.evidence_versions),
  );
}

/**
 * Returns the stored decision (with its in-scope placement) for an identical
 * retry; a different body under the same intent throws
 * IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST and writes nothing.
 */
export function replayApproval<T extends StoredApproval>(
  prisma: PrismaService,
  stored: T,
  args: {
    id: string;
    tenantId: string;
    approverId: string;
    input: ApproveAttachmentDto;
  },
  organizationWhere: Record<string, unknown>,
) {
  const decision = replayOrIntentConflict(
    stored,
    sameApprovalRequest(stored, args.approverId, args.input),
  );
  return withPlacement(
    prisma,
    decision,
    args.id,
    args.tenantId,
    organizationWhere,
  );
}
