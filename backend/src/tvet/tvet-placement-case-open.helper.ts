import { BadRequestException, ConflictException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  PlacementCaseOpenDto,
  PlacementCaseOpenKind,
} from './dto/placement-case.dto';
import { PlacementGrantSource } from './tvet-placement-capability.guard';
import { replayOrIntentConflict } from './tvet-placement-intent.helper';
import {
  assertCaseOwnerIsStaff,
  emitPlacementCaseSignal,
  loadPlacementForCase,
  refuseCase,
  ScopedPlacement,
} from './tvet-placement-case-scope.helper';

const OPERATION = 'placement.case.open';

/** The placement statuses in which each case kind can be recorded. */
const OPEN_FROM: Record<PlacementCaseOpenKind, readonly string[]> = {
  employer_outage: ['ongoing', 'suspended'],
  changed_supervisor: ['approved', 'ongoing', 'suspended'],
  unsafe_placement: ['ongoing', 'suspended'],
  disputed_entry: ['ongoing', 'suspended'],
  device_loss: ['ongoing', 'suspended'],
  early_termination: ['ongoing', 'suspended'],
};
const SUBJECT_KINDS: readonly PlacementCaseOpenKind[] = [
  'changed_supervisor',
  'disputed_entry',
];

/** The case kind's own inputs: a subject for supervisor/dispute, a declared count for device loss. */
async function assertKindInputs(
  prisma: PrismaService,
  tenantId: string,
  placementId: string,
  input: PlacementCaseOpenDto,
): Promise<void> {
  const subject = input.subject_id ?? null;
  const declared = input.declared_unsynced_count ?? null;
  if (SUBJECT_KINDS.includes(input.kind) !== (subject !== null)) {
    throw new BadRequestException(
      'subject_id is required for changed_supervisor and disputed_entry and refused otherwise',
    );
  }
  if ((input.kind === 'device_loss') !== (declared !== null)) {
    throw new BadRequestException(
      'declared_unsynced_count is required for device_loss and refused otherwise',
    );
  }
  if (input.kind === 'changed_supervisor') {
    const replacement = await prisma.placement_supervisor_assignments.findFirst(
      {
        where: {
          id: subject!,
          tenant_id: tenantId,
          placement_id: placementId,
          replaces_id: { not: null },
        },
        select: { id: true },
      },
    );
    if (!replacement) {
      throw new BadRequestException(
        'subject_id is not a supervisor replacement of this placement',
      );
    }
  }
  if (input.kind === 'disputed_entry') {
    const dispute = await prisma.placement_log_disputes.findFirst({
      where: {
        id: subject!,
        tenant_id: tenantId,
        attachment_logbooks: {
          tenant_id: tenantId,
          attachment_id: placementId,
        },
      },
      select: { id: true },
    });
    if (!dispute) {
      throw new BadRequestException(
        'subject_id is not a dispute of this placement',
      );
    }
  }
}

function sameOpen(
  stored: {
    kind: string;
    placement_base_version: number;
    owner_id: string;
    reason: string;
    subject_id: string | null;
    declared_unsynced_count: number | null;
  },
  input: PlacementCaseOpenDto,
): boolean {
  return (
    stored.kind === input.kind &&
    stored.placement_base_version === input.base_version &&
    stored.owner_id === input.owner_id &&
    stored.reason === input.reason &&
    stored.subject_id === (input.subject_id ?? null) &&
    stored.declared_unsynced_count === (input.declared_unsynced_count ?? null)
  );
}

/**
 * feature-92 FR-015 / FR-017: record an explicit case state against a
 * placement. Capability-gated (deny by default), idempotent by intent_id,
 * compare-and-set on the placement base version, audited in the same
 * transaction. An unsafe_placement case on a running placement suspends it in
 * that transaction, so every new attestation is refused from the commit on
 * (PLACEMENT_ATTESTATION_STOPPED). A device_loss case snapshots how many
 * entries the server already holds; nothing is reconstructed from the claim.
 * Opening a case never completes a placement and reads no clock as a rule.
 */
export async function openPlacementCase(
  prisma: PrismaService,
  audit: AuditService,
  grants: PlacementGrantSource,
  args: {
    placementId: string;
    tenantId: string;
    actorId: string;
    input: PlacementCaseOpenDto;
    organizationScope?: ActorOrganizationScope;
  },
) {
  const { placementId, tenantId, actorId, input } = args;
  const placement: ScopedPlacement = await loadPlacementForCase(
    prisma,
    grants,
    {
      placementId,
      tenantId,
      actorId,
      capability: 'placement.case.open',
      capabilityScope: input.kind,
      organizationScope: args.organizationScope,
    },
  );
  const intentWhere = {
    tenant_id: tenantId,
    placement_id: placementId,
    intent_id: input.intent_id,
  };
  const replay = await prisma.placement_cases.findFirst({ where: intentWhere });
  if (replay) {
    emitPlacementCaseSignal('replayed', {
      caseId: replay.id,
      placementId,
      kind: replay.kind,
      state: replay.state,
    });
    return replayOrIntentConflict(replay, sameOpen(replay, input));
  }

  if (!OPEN_FROM[input.kind].includes(placement.status)) {
    throw refuseCase(
      OPERATION,
      ErrorCode.PLACEMENT_CASE_STATE_INVALID,
      'This case cannot be recorded for the placement in its current status',
      { kind: input.kind, status: placement.status },
    );
  }
  if (placement.placement_version !== input.base_version) {
    throw new DomainException(
      ErrorCode.WORKFLOW_VERSION_STALE,
      'Placement changed since the base version was read',
      { currentVersion: placement.placement_version },
    );
  }
  await assertKindInputs(prisma, tenantId, placementId, input);
  await assertCaseOwnerIsStaff(
    prisma,
    tenantId,
    placement.organizationId,
    input.owner_id,
  );
  const already = await prisma.placement_cases.findFirst({
    where: {
      tenant_id: tenantId,
      placement_id: placementId,
      kind: input.kind,
      state: { not: 'closed' },
    },
    select: { id: true },
  });
  if (already) {
    throw refuseCase(
      OPERATION,
      ErrorCode.PLACEMENT_CASE_ALREADY_OPEN,
      'A case of this kind is already open for the placement',
      { case_id: already.id },
    );
  }

  const suspend =
    input.kind === 'unsafe_placement' && placement.status === 'ongoing';
  const syncedCount =
    input.kind === 'device_loss'
      ? await prisma.attachment_logbooks.count({
          where: { tenant_id: tenantId, attachment_id: placementId },
        })
      : null;

  try {
    const created = await prisma.$transaction(async (tx) => {
      if (suspend) {
        const claim = await tx.industry_attachments.updateMany({
          where: {
            id: placementId,
            tenant_id: tenantId,
            status: 'ongoing',
            placement_version: input.base_version,
          },
          data: { status: 'suspended', placement_version: { increment: 1 } },
        });
        if (claim.count === 0) {
          throw new DomainException(
            ErrorCode.WORKFLOW_VERSION_STALE,
            'Placement changed since the base version was read',
          );
        }
      }
      const row = await tx.placement_cases.create({
        data: {
          tenant_id: tenantId,
          organization_id: placement.organizationId,
          placement_id: placementId,
          kind: input.kind,
          state: 'open',
          owner_id: input.owner_id,
          placement_base_version: input.base_version,
          placement_status_at_open: placement.status,
          suspended_placement: suspend,
          subject_id: input.subject_id ?? null,
          declared_unsynced_count: input.declared_unsynced_count ?? null,
          synced_entry_count: syncedCount,
          reason: input.reason,
          intent_id: input.intent_id,
          opened_by: actorId,
        },
      });
      await audit.logAwait(
        {
          tenantId,
          userId: actorId,
          action: 'CREATE',
          resourceType: 'placement_case',
          resourceId: row.id,
          changes: {
            event: 'placement.recovery_opened',
            placement_id: placementId,
            kind: input.kind,
            state: 'open',
            intent_id: input.intent_id,
          },
        },
        { tx },
      );
      if (suspend) {
        await audit.logAwait(
          {
            tenantId,
            userId: actorId,
            action: 'UPDATE',
            resourceType: 'industry_attachment',
            resourceId: placementId,
            changes: {
              transition: 'suspend',
              case_id: row.id,
              base_version: input.base_version,
              intent_id: input.intent_id,
            },
          },
          { tx },
        );
      }
      return row;
    });
    emitPlacementCaseSignal('opened', {
      caseId: created.id,
      placementId,
      kind: created.kind,
      state: created.state,
      suspended: suspend,
    });
    return created;
  } catch (err) {
    // A concurrent retry of this intent may have committed first.
    const prior = await prisma.placement_cases.findFirst({
      where: intentWhere,
    });
    if (prior) return replayOrIntentConflict(prior, sameOpen(prior, input));
    if (err instanceof DomainException) throw err;
    throw new ConflictException(
      'The placement case could not be recorded; reload and retry',
    );
  }
}
