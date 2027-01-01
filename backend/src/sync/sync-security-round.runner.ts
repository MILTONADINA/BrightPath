import { BadRequestException } from '@nestjs/common';
import { JoinableDbClient } from '../common/joined-transaction.helper';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { assertRoundOwnership } from '../security-ops/security-round-ownership.guard';
import { assertSecurityPrincipalInScope } from '../security-ops/security-record-scope.helper';
import { resolveRoundSchool } from '../security-ops/security-round-school.helper';
import { SyncPushSecurityRoundDto } from './dto/sync-push-security-round.dto';
import { throwSyncConflict } from './sync-upsert.helpers';
import { SyncUpsertResult } from './sync-upsert.runners';
import { NO_TARGET_ANSWER, SyncTargetAdmitted } from './sync-target-admitted';

export const MAX_SECURITY_ROUND_CLOCK_SKEW_MS = 5 * 60 * 1000;

/**
 * No direct route edits or deletes a patrol round: POST /security-ops/rounds
 * answers an existing id with the stored round unchanged, and there is no
 * PATCH or DELETE. A sync edit or delete is therefore refused for everyone
 * (feature 33 FR-012: "a replay never overwrites a later correction").
 */
export function refuseSecurityRoundRewrite(): DomainException {
  return new DomainException(
    ErrorCode.OPERATION_NOT_PERMITTED,
    'This operation is not permitted.',
  );
}

/** Whether a create-shaped replay carries what the stored round holds. An
 *  omitted field means the create's default; an omitted round_time was set by
 *  the database, so there is nothing to compare. */
function isSameRound(
  stored: {
    checkpoint: string;
    status: string;
    notes: string | null;
    round_time: Date;
  },
  dto: SyncPushSecurityRoundDto,
  capturedAt: Date | undefined,
): boolean {
  return (
    stored.checkpoint === dto.checkpoint &&
    stored.status === (dto.status ?? 'clear') &&
    stored.notes === (dto.notes ?? null) &&
    (!capturedAt || stored.round_time.getTime() === capturedAt.getTime())
  );
}

/**
 * Offline security patrol round, admitted by exactly the rules of the direct
 * route POST /security-ops/rounds (SecurityRoundsService.create). The caller
 * (SyncUpsertService) has already required the `security.round.record`
 * capability grant (assertSecurityCapabilityGranted, the guard's own rule).
 * Here: the officer's campus must be in the caller's school scope
 * (assertSecurityPrincipalInScope); a replay of an existing id must come from
 * the round's own officer or a narrowing-privileged role in scope
 * (assertRoundOwnership) and, carrying the stored content, answers the stored
 * round unchanged; different content without a base is a conflict (feature 57
 * FR-032); an edit (a base version on an existing round) is refused, as no
 * direct route offers it. tenant_id and officer_id are server-derived.
 */
export async function upsertSecurityRound(
  prisma: JoinableDbClient,
  audit: AuditService,
  dto: SyncPushSecurityRoundDto,
  userId: string,
  tenantId: string,
  roles: string[] | undefined,
  scope: ActorOrganizationScope,
  admitted: SyncTargetAdmitted = NO_TARGET_ANSWER,
): Promise<SyncUpsertResult> {
  const capturedAt = dto.round_time ? new Date(dto.round_time) : undefined;
  if (
    capturedAt &&
    capturedAt.getTime() > Date.now() + MAX_SECURITY_ROUND_CLOCK_SKEW_MS
  ) {
    throw new BadRequestException({
      code: 'SYNC.ROUND_TIME_AHEAD',
      message: 'round_time cannot be more than 5 minutes in the future',
      corrected_round_time: new Date().toISOString(),
    });
  }
  await assertSecurityPrincipalInScope(prisma, tenantId, userId, scope);

  const existing = await prisma.security_rounds.findFirst({
    where: { id: dto.id, tenant_id: tenantId },
  });
  if (existing) {
    await assertSecurityPrincipalInScope(
      prisma,
      tenantId,
      existing.officer_id,
      scope,
    );
    assertRoundOwnership(existing, userId, roles);
    await admitted();
    // A real edit carries a base version: no direct route.
    if (dto._base_updated_at) throw refuseSecurityRoundRewrite();
    // FR-032: only the stored content replays without a base. Different
    // content is refused with the server version, never answered as written.
    if (!isSameRound(existing, dto, capturedAt)) throwSyncConflict(existing);
    return {
      success: true,
      id: existing.id,
      server_updated_at: existing.updated_at.toISOString(),
      created: false,
    };
  }

  const school = await resolveRoundSchool(prisma, tenantId, userId);
  await admitted();
  const c = await prisma.security_rounds.create({
    data: {
      id: dto.id,
      tenant_id: tenantId,
      organization_id: school,
      checkpoint: dto.checkpoint,
      status: dto.status ?? 'clear',
      notes: dto.notes ?? null,
      officer_id: userId,
      // The on-device patrol time, NOT the sync time — a round logged in a
      // no-signal area must keep its true time or rounds/today and the
      // activity log order by reconnect time. Absent (old clients), the DB
      // default now() applies.
      ...(capturedAt ? { round_time: capturedAt } : {}),
    },
  });
  audit.log({
    tenantId,
    userId,
    action: 'CREATE',
    resourceType: 'SecurityRound',
    resourceId: c.id,
    changes: { via: 'offline-sync' },
  });
  return {
    success: true,
    id: c.id,
    server_updated_at: c.updated_at.toISOString(),
    created: true,
  };
}
