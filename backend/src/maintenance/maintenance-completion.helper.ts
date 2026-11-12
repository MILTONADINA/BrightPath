import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CompleteWorkOrderDto } from './dto/maintenance-completion.dto';
import {
  type MaintenanceActorContext,
  maintenanceScopeWhere,
} from './maintenance-scope.helper';
import { completionDigest } from './maintenance-completion-digest.helper';
import { UpdateMaintenanceRequestDto } from './dto/maintenance.dto';
import { intentReusedWithDifferentRequest } from '../assets/asset-intent-conflict.helper';
import { recordAssetModelSignal } from '../assets/asset-model-signals.helper';

/**
 * FR-006: a PATCH may not set a work order to completed. Completion is only the
 * inspected completion endpoint, which records the acceptance first.
 */
export function assertPatchDoesNotComplete(
  dto: UpdateMaintenanceRequestDto,
  requestId?: string,
) {
  if (dto.status === 'completed') {
    // FR-016 AC-011: redacted maintenance_acceptance_missing_total signal.
    recordAssetModelSignal(
      'maintenance_acceptance_missing_total',
      'maintenance.request.update',
      requestId,
    );
    throw new UnprocessableEntityException({
      code: 'MAINTENANCE.ACCEPTANCE.MISSING',
      message:
        'A work order is completed only with an inspected completion record.',
    });
  }
}

/**
 * FR-006 (BP-BLUEPRINT-0752-001): completes a work order only from an inspected
 * completion. Refusals are checked before any write:
 *   - no accepted inspection -> 422 MAINTENANCE.ACCEPTANCE.MISSING;
 *   - the performer accepting their own work -> 403 SEPARATION_OF_DUTIES;
 *   - a performer outside the tenant -> 400 (no cross-tenant reference);
 *   - a work-order version that moved -> 409 MAINTENANCE.WORK_ORDER.STALE.
 * In one transaction the completion row (with its acceptance) is inserted first
 * and the status moves to completed by a compare-and-set on the version; the
 * database trigger independently refuses a completed status without the row.
 * A replay of the same intent returns the original completion.
 */
export async function completeWorkOrderAtomic(
  prisma: PrismaService,
  ctx: MaintenanceActorContext,
  requestId: string,
  actorId: string,
  dto: CompleteWorkOrderDto,
) {
  const tenantId = ctx.tenantId;
  const scopeWhere = maintenanceScopeWhere(ctx);
  if (!dto.inspectionAccepted) {
    // FR-016 AC-011: redacted maintenance_acceptance_missing_total signal.
    recordAssetModelSignal(
      'maintenance_acceptance_missing_total',
      'maintenance.work_order.complete',
      requestId,
    );
    throw new UnprocessableEntityException({
      code: 'MAINTENANCE.ACCEPTANCE.MISSING',
      message: 'No accepted inspection; the work order stays in progress.',
    });
  }
  if (dto.performerRef === actorId) {
    throw new ForbiddenException({
      code: 'MAINTENANCE.ACCEPTANCE.SEPARATION_OF_DUTIES',
      message: 'The performer of maintenance cannot accept their own work.',
    });
  }
  const performer = await prisma.profiles.findFirst({
    where: { id: dto.performerRef, tenant_id: tenantId },
    select: { id: true },
  });
  if (!performer)
    throw new BadRequestException('Performer not found in tenant');

  const digest = completionDigest(requestId, dto);
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    const prior = await tx.maintenance_completions.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (prior) {
      if (prior.intent_digest !== digest) {
        throw intentReusedWithDifferentRequest('completion');
      }
      return prior;
    }
    const request = await tx.maintenance_requests.findFirst({
      where: { id: requestId, ...scopeWhere },
      select: { status: true, work_order_version: true },
    });
    if (!request) throw new NotFoundException('Maintenance request not found');
    if (request.status === 'completed' || request.status === 'cancelled') {
      throw new ConflictException(`Work order is already ${request.status}`);
    }
    if (request.work_order_version !== dto.workOrderVersion) {
      throw new ConflictException({
        code: 'MAINTENANCE.WORK_ORDER.STALE',
        message: 'The work order changed; reload it and retry.',
      });
    }

    const completion = await tx.maintenance_completions.create({
      data: {
        tenant_id: tenantId,
        maintenance_request_id: requestId,
        intent_id: dto.intent_id,
        intent_digest: digest,
        work_order_version: dto.workOrderVersion,
        performer_ref: dto.performerRef,
        performed_at: new Date(dto.performedAt),
        findings: dto.findings ?? null,
        cost_amount: dto.cost.amount,
        cost_currency: dto.cost.currency,
        finance_ref: dto.financeRef,
        inspection_ref: dto.inspectionRef,
        next_due_rule: dto.nextDueRule,
        accepted_by: actorId,
        created_by: actorId,
      },
    });
    const { count } = await tx.maintenance_requests.updateMany({
      where: {
        id: requestId,
        ...scopeWhere,
        status: request.status,
        work_order_version: dto.workOrderVersion,
      },
      data: { status: 'completed', completed_at: now, updated_at: now },
    });
    if (count !== 1) {
      throw new ConflictException({
        code: 'MAINTENANCE.WORK_ORDER.STALE',
        message: 'The work order changed; reload it and retry.',
      });
    }
    return completion;
  });
}
