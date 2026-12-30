import { DomainException, ErrorCode } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';
import { intentReusedWithDifferentRequest } from '../assets/asset-intent-conflict.helper';
import { type AssetLeafContext } from '../assets/asset-stock-model.helper';
import { MaintenanceCompletionCorrectionDto } from './dto/maintenance-completion-correction.dto';
import { completionDigest } from './maintenance-completion-digest.helper';
import {
  findingsDetailJson,
  schoolLocalInstant,
} from './maintenance-asset-binding.helper';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

function refuse(code: ErrorCode, message: string): never {
  throw new DomainException(code, message);
}

/** The pre-write refusals a correction shares with a completion. */
async function assertCorrectionAcceptance(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  dto: MaintenanceCompletionCorrectionDto,
): Promise<void> {
  if (!dto.inspectionAccepted) {
    refuse(
      ErrorCode.MAINTENANCE_ACCEPTANCE_MISSING,
      'A correction also needs an accepted independent inspection.',
    );
  }
  if (dto.performerRef === actorId) {
    refuse(
      ErrorCode.MAINTENANCE_ACCEPTANCE_SEPARATION_OF_DUTIES,
      'The performer of maintenance cannot accept their own work.',
    );
  }
  const performer = await prisma.profiles.findFirst({
    where: { id: dto.performerRef, tenant_id: tenantId },
    select: { id: true },
  });
  if (!performer) {
    refuse(ErrorCode.VALIDATION_FIELD_INVALID, 'Performer not found in tenant');
  }
}

/**
 * FR-006, US-59.3 (BP-BLUEPRINT-0752-001): a correction appends a NEW completion
 * row with supersedes_completion_id set; the original row (its work, performer,
 * acceptance and instants) is never updated, so the original work and approval
 * provenance are retained. Refusals before any write:
 *   - no accepted inspection -> 422 MAINTENANCE.ACCEPTANCE.MISSING;
 *   - performer accepting own work -> 403 SEPARATION_OF_DUTIES;
 *   - work order or completion outside the caller's tenant and school leaf
 *     -> 404 (no existence leak);
 *   - the superseded row is not the latest in its chain
 *     -> 409 MAINTENANCE.COMPLETION.SUPERSEDED (the partial unique index on
 *     supersedes_completion_id is the database backstop);
 *   - a body that names another work-order version than the corrected row
 *     -> 409 MAINTENANCE.WORK_ORDER.STALE;
 *   - the same intent with a different body -> 409 (replay returns the row).
 * The correction and its audit row commit in one transaction. The work order
 * status is not touched (it stays completed).
 */
export async function correctCompletionAtomic(
  prisma: PrismaService,
  ctx: AssetLeafContext,
  requestId: string,
  actorId: string,
  dto: MaintenanceCompletionCorrectionDto,
) {
  const tenantId = ctx.tenantId;
  await assertCorrectionAcceptance(prisma, tenantId, actorId, dto);
  const digest = completionDigest(requestId, dto, dto.supersedesCompletionId);
  const performedAt = new Date(dto.performedAt);
  const local = await schoolLocalInstant(prisma, tenantId, performedAt);
  return prisma.$transaction(async (tx) => {
    const prior = await tx.maintenance_completions.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (prior) {
      if (
        !ctx.leafIds.includes(prior.organization_id) ||
        prior.intent_digest !== digest
      ) {
        throw intentReusedWithDifferentRequest('completion correction');
      }
      return prior;
    }
    const request = await tx.maintenance_requests.findFirst({
      where: {
        id: requestId,
        tenant_id: tenantId,
        organization_id: { in: ctx.leafIds },
      },
      select: { id: true, organization_id: true, asset_id: true, status: true },
    });
    if (!request?.organization_id) {
      refuse(ErrorCode.RESOURCE_NOT_FOUND, 'Maintenance request not found');
    }
    const organizationId = request.organization_id;
    const original = await tx.maintenance_completions.findFirst({
      where: {
        id: dto.supersedesCompletionId,
        tenant_id: tenantId,
        organization_id: organizationId,
        maintenance_request_id: requestId,
      },
    });
    if (!original) {
      refuse(
        ErrorCode.MAINTENANCE_COMPLETION_NOT_FOUND,
        'That completion is not part of this work order.',
      );
    }
    const successor = await tx.maintenance_completions.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        supersedes_completion_id: original.id,
      },
      select: { id: true },
    });
    if (successor) {
      refuse(
        ErrorCode.MAINTENANCE_COMPLETION_SUPERSEDED,
        'That completion was already corrected; correct the latest record.',
      );
    }
    if (dto.workOrderVersion !== original.work_order_version) {
      refuse(
        ErrorCode.MAINTENANCE_WORK_ORDER_STALE,
        'A correction binds the work-order version of the record it corrects.',
      );
    }
    const correction = await tx.maintenance_completions.create({
      data: {
        tenant_id: tenantId,
        organization_id: organizationId,
        maintenance_request_id: requestId,
        asset_id: request.asset_id,
        intent_id: dto.intent_id,
        intent_digest: digest,
        work_order_version: original.work_order_version,
        performer_ref: dto.performerRef,
        performed_at: performedAt,
        performed_local_date: local.date,
        performed_local_time: local.time,
        performed_timezone: local.timezone,
        findings: dto.findings ?? null,
        findings_detail: findingsDetailJson(dto.findingsDetail),
        cost_amount: dto.cost.amount,
        cost_currency: dto.cost.currency,
        finance_ref: dto.financeRef,
        inspection_ref: dto.inspectionRef,
        next_due_rule: dto.nextDueRule,
        accepted_by: actorId,
        supersedes_completion_id: original.id,
        created_by: actorId,
      },
    });
    await writeAuditWithFact(tx, {
      data: {
        tenant_id: tenantId,
        school_id: organizationId,
        user_id: actorId,
        action: 'CREATE',
        resource_type: 'MaintenanceCompletion',
        resource_id: correction.id,
        changes: {
          event: 'maintenance.work_order.completion_corrected',
          maintenance_request_id: requestId,
          supersedes_completion_id: original.id,
          original_accepted_by: original.accepted_by,
          original_performer_ref: original.performer_ref,
          work_order_version: original.work_order_version,
        },
        status: 'success',
      },
    });
    return correction;
  });
}
