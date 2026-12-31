import { ConflictException, type Logger } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { EXIT_WORK_ITEM_KINDS } from '../common/capabilities/principal-capabilities.capabilities';
import { evaluatePrincipalAuthority } from '../common/graph-principal-capabilities-policy-helper';
import {
  canonicalActor,
  canonicalPersonId,
  canonicalSchoolId,
} from './canonical-ids.helper';
import { refuse, requestDigest } from './principal-capabilities.helper';
import {
  EXIT_ITEM_INITIAL_STATE,
  runExitFence,
} from './principal-exit-fence.helper';
import { assertAdministratorRemovable } from './principal-exit-role-grants.helper';
import { type PrincipalActor } from './principal-capabilities.guard';
import type { PrincipalCapabilitiesService } from './principal-capabilities.service';
import { type PrincipalCapabilitiesExitFenceDto } from './dto/principal-capabilities.dto';

/**
 * Exit-fence bodies of PrincipalAccessAdminService
 * (FEATURE-30), moved verbatim so the service stays under its cap. The
 * service's collaborators are passed in explicitly.
 */
export interface PrincipalAccessAdminDeps {
  readonly prisma: PrismaService;
  readonly grants: PrincipalCapabilitiesService;
  readonly logger: Logger;
}

export interface ExitFenceRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  principal_id: string;
  created_by: string;
  effective_at: Date;
}

/** Schedules an exit fence with one separately reported work item per duty (FR-013, FR-017). */
export async function scheduleExitFence(
  deps: PrincipalAccessAdminDeps,
  caller: PrincipalActor,
  body: PrincipalCapabilitiesExitFenceDto,
) {
  // One spelling before the own-exit check, digest and write (FR-034).
  const actor = canonicalActor(caller);
  const dto = { ...body };
  dto.principal_id = canonicalPersonId(dto.principal_id);
  dto.organization_id = canonicalSchoolId(dto.organization_id);
  if (dto.principal_id === actor.principalId) {
    refuse(
      ErrorCode.ACCESS_GRANT_SELF_ESCALATION,
      'You cannot fence your own exit',
    );
  }
  const digest = requestDigest(dto);
  const where = {
    tenant_id: actor.tenantId,
    organization_id: dto.organization_id,
  };
  const prior = await deps.prisma.access_exit_fences.findFirst({
    where: { ...where, intent_id: dto.intent_id },
  });
  if (prior && prior.request_digest !== digest) {
    throw new ConflictException({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
  }
  const fence =
    prior ??
    (await deps.prisma.$transaction(async (tx) => {
      // Refused here, not at the boundary, when it could never complete.
      await assertAdministratorRemovable(tx, {
        tenantId: actor.tenantId,
        organizationId: dto.organization_id,
        principalId: dto.principal_id,
        actorId: actor.principalId,
        now: new Date(),
      });
      const created = await tx.access_exit_fences.create({
        data: {
          ...where,
          principal_id: dto.principal_id,
          effective_at: new Date(dto.effective_at),
          status: 'SCHEDULED',
          created_by: actor.principalId,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
      });
      await tx.access_exit_work_items.createMany({
        data: EXIT_WORK_ITEM_KINDS.map((kind) => ({
          ...where,
          fence_id: created.id,
          kind,
          state: EXIT_ITEM_INITIAL_STATE[kind],
        })),
      });
      return created;
    }));
  return { fence, ...(await processExitFence(deps, fence, new Date())) };
}

/**
 * Processes one fence under its own tenant and school predicates. The
 * creator's fence authority is re-checked first (FR-003); a revoked creator
 * leaves the fence for attention.
 */
export async function processExitFence(
  deps: PrincipalAccessAdminDeps,
  fence: ExitFenceRow,
  now: Date,
) {
  if (now.getTime() < fence.effective_at.getTime())
    return { due: false, items: {} };
  const where = {
    id: fence.id,
    tenant_id: fence.tenant_id,
    organization_id: fence.organization_id,
  };
  const decision = await evaluatePrincipalAuthority(deps.grants.store(), {
    tenantId: fence.tenant_id,
    principalId: fence.created_by,
    organizationId: fence.organization_id,
    operationId: 'access.exit.fence',
    at: now,
    context: { path: 'job', mfaVerified: true },
  });
  if (!decision.allowed) {
    deps.logger.warn(`exit fence held for attention: ${decision.reason}`);
    await deps.prisma.access_exit_fences.updateMany({
      where,
      data: { status: 'ATTENTION', updated_at: now },
    });
    return { due: true, items: {} };
  }
  const result = await runExitFence(deps.prisma, fence, now);
  if (['GRANTS', 'SESSIONS'].every((k) => result.items[k] === 'DONE')) {
    await deps.prisma.access_exit_fences.updateMany({
      where,
      data: { status: 'FENCED', updated_at: now },
    });
  }
  return result;
}
