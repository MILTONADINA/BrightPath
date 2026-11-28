import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { PlacementOutcomeDto } from './dto/placement-outcome.dto';
import { attachmentOrganizationWhere } from './tvet-organization-scope.helper';
import {
  assertPlacementCapability,
  PlacementGrantSource,
} from './tvet-placement-capability.guard';
import { assertAssessorIndependent } from './tvet-placement-conflict.helper';
import { replayOrIntentConflict } from './tvet-placement-intent.helper';
import { evaluateCompletion } from './tvet-placement-outcome-rule.helper';
import { scalarText } from '../common/scalar-text.helper';

/** Statuses an outcome closes: the decision ends the placement's running life. */
const TERMINAL = ['completed', 'incomplete', 'terminated'];
/** Which outcomes may be recorded from which running status. */
const ALLOWED_FROM: Record<string, string[]> = {
  completed: ['ongoing'],
  incomplete: ['ongoing', 'suspended'],
  suspended: ['ongoing'],
  terminated: ['ongoing', 'suspended'],
};

const canonicalEvidence = (refs: PlacementOutcomeDto['evidence_refs']) =>
  refs
    .map((r) => `${r.kind}:${r.id}`)
    .sort()
    .join('|');

/** Reads the stored evidence_refs JSON back into the canonical comparison form. */
function storedEvidence(json: Prisma.JsonValue): string {
  if (!Array.isArray(json)) return '';
  return json
    .map((r) =>
      r !== null && typeof r === 'object' && !Array.isArray(r)
        ? `${scalarText(r.kind)}:${scalarText(r.id)}`
        : '',
    )
    .sort()
    .join('|');
}

type Args = {
  placementId: string;
  tenantId: string;
  actorId: string;
  input: PlacementOutcomeDto;
  organizationScope?: ActorOrganizationScope;
};

async function assertEvidenceBelongs(
  prisma: PrismaService,
  tenantId: string,
  placementId: string,
  refs: PlacementOutcomeDto['evidence_refs'],
): Promise<void> {
  const entries = refs.filter((r) => r.kind === 'log_entry').map((r) => r.id);
  const components = refs
    .filter((r) => r.kind === 'assessment_component')
    .map((r) => r.id);
  const [foundEntries, foundComponents] = await Promise.all([
    entries.length
      ? prisma.attachment_logbooks.count({
          where: {
            id: { in: entries },
            tenant_id: tenantId,
            attachment_id: placementId,
          },
        })
      : 0,
    components.length
      ? prisma.placement_assessment_components.count({
          where: {
            id: { in: components },
            tenant_id: tenantId,
            placement_id: placementId,
          },
        })
      : 0,
  ]);
  if (
    foundEntries !== new Set(entries).size ||
    foundComponents !== new Set(components).size
  ) {
    throw new BadRequestException(
      'An evidence reference does not belong to this placement',
    );
  }
}

/**
 * feature-92 FR-012: one reasoned, versioned, idempotent outcome decision.
 * Capability-gated (deny by default) and conflict-checked. `completed` is only
 * recorded when the approved assessment schema's own rule is met by recorded
 * outcomes and no log entry is disputed; incomplete, suspended and terminated
 * are the authority's explicit decisions. The placement status flip (a
 * compare-and-set on the base version), the immutable outcome row and its
 * audit commit together. A date passing never reaches this code.
 */
export async function recordPlacementOutcome(
  prisma: PrismaService,
  audit: AuditService,
  grants: PlacementGrantSource,
  args: Args,
) {
  const { placementId, tenantId, actorId, input } = args;
  const scope = args.organizationScope
    ? attachmentOrganizationWhere(args.organizationScope)
    : {};
  const placement = await prisma.industry_attachments.findFirst({
    where: { id: placementId, tenant_id: tenantId, ...scope },
    select: {
      status: true,
      placement_version: true,
      student_id: true,
      students: { select: { organization_id: true } },
      student_program_enrollments: { select: { program_id: true } },
    },
  });
  if (!placement) throw new NotFoundException('Attachment not found');
  const organizationId = placement.students.organization_id;
  await assertPlacementCapability(
    grants,
    { tenantId, actorId, organizationId, scope: input.outcome_kind },
    'placement.outcome.record',
  );

  const replay = await prisma.placement_outcomes.findFirst({
    where: {
      tenant_id: tenantId,
      placement_id: placementId,
      intent_id: input.intent_id,
    },
  });
  if (replay) {
    return replayOrIntentConflict(
      replay,
      replay.outcome_kind === input.outcome_kind &&
        replay.base_version === input.base_version &&
        replay.reason === input.reason &&
        replay.decided_by === actorId &&
        storedEvidence(replay.evidence_refs) ===
          canonicalEvidence(input.evidence_refs),
    );
  }
  await assertAssessorIndependent(
    prisma,
    tenantId,
    { id: placementId, studentId: placement.student_id },
    actorId,
    'placement.outcome',
  );

  if (TERMINAL.includes(placement.status)) {
    const existing = await prisma.placement_outcomes.findFirst({
      where: { tenant_id: tenantId, placement_id: placementId },
      orderBy: { created_at: 'desc' },
      select: { id: true, outcome_kind: true },
    });
    throw new DomainException(
      ErrorCode.PLACEMENT_OUTCOME_EXISTS,
      'The placement already has a recorded outcome',
      {
        outcome_id: existing?.id ?? null,
        outcome_kind: existing?.outcome_kind ?? null,
      },
    );
  }
  const allowedFrom = ALLOWED_FROM[input.outcome_kind];
  if (!allowedFrom.includes(placement.status)) {
    throw new ConflictException(
      `A ${input.outcome_kind} outcome cannot be recorded from a ${placement.status} placement`,
    );
  }
  if (placement.placement_version !== input.base_version) {
    throw new DomainException(
      ErrorCode.WORKFLOW_VERSION_STALE,
      'Placement changed since the base version was read',
      { currentVersion: placement.placement_version },
    );
  }
  if (input.outcome_kind === 'completed' && input.evidence_refs.length === 0) {
    throw new BadRequestException(
      'A completed outcome needs evidence references',
    );
  }
  await assertEvidenceBelongs(
    prisma,
    tenantId,
    placementId,
    input.evidence_refs,
  );

  let schemaVersion: number | null = null;
  let snapshot: Prisma.InputJsonValue = {};
  if (input.outcome_kind === 'completed') {
    const rule = await evaluateCompletion(prisma, {
      tenantId,
      placementId,
      programId: placement.student_program_enrollments.program_id,
    });
    if (rule.gaps.length > 0) {
      throw new DomainException(
        ErrorCode.PLACEMENT_OUTCOME_RULE_UNMET,
        'The approved assessment rule is not met, so the placement cannot be completed',
        { unmet: rule.gaps },
      );
    }
    schemaVersion = rule.schemaVersion;
    snapshot = rule.snapshot;
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const claim = await tx.industry_attachments.updateMany({
        where: {
          id: placementId,
          tenant_id: tenantId,
          status: { in: allowedFrom },
          placement_version: input.base_version,
          ...scope,
        },
        data: {
          status: input.outcome_kind,
          under_review: false,
          placement_version: { increment: 1 },
        },
      });
      if (claim.count === 0) {
        throw new DomainException(
          ErrorCode.WORKFLOW_VERSION_STALE,
          'Placement changed since the base version was read',
        );
      }
      const outcome = await tx.placement_outcomes.create({
        data: {
          tenant_id: tenantId,
          organization_id: organizationId,
          placement_id: placementId,
          outcome_kind: input.outcome_kind,
          base_version: input.base_version,
          reason: input.reason,
          evidence_refs: input.evidence_refs.map((r) => ({
            kind: r.kind,
            id: r.id,
          })),
          schema_version: schemaVersion,
          rule_snapshot: snapshot,
          decided_by: actorId,
          intent_id: input.intent_id,
        },
      });
      await audit.logAwait(
        {
          tenantId,
          userId: actorId,
          action: 'UPDATE',
          resourceType: 'industry_attachment',
          resourceId: placementId,
          changes: {
            decision: input.outcome_kind,
            outcome_id: outcome.id,
            base_version: input.base_version,
            intent_id: input.intent_id,
          },
        },
        { tx },
      );
      return outcome;
    });
  } catch (err) {
    // A concurrent retry of this intent may have committed first.
    const prior = await prisma.placement_outcomes.findFirst({
      where: {
        tenant_id: tenantId,
        placement_id: placementId,
        intent_id: input.intent_id,
      },
    });
    if (prior) return prior;
    throw err;
  }
}
