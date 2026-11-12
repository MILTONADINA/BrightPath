import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { JoinableDbClient } from '../common/joined-transaction.helper';
import { AuditService } from '../audit/audit.service';
import { assertNoConflict, throwSyncConflict } from './sync-upsert.helpers';
import { SyncPushSecurityRoundDto } from './dto/sync-push-security-round.dto';
import { SyncUpsertResult } from './sync-upsert.runners';
import { atTimestampVersion } from '../common/timestamp-version';

// Privileged roles that may update ANY round in the tenant; a plain SECURITY
// officer is confined to their own rounds (officer_id). Mirrors the per-record
// ownership rule the online security-ops path enforces.
const PRIVILEGED_ROUND_ROLES = ['admin', 'principal'];
export const MAX_SECURITY_ROUND_CLOCK_SKEW_MS = 5 * 60 * 1000;

/**
 * Tenant-scoped, idempotent, last-write-wins upsert of an offline security
 * patrol round. tenant_id + officer_id are server-derived. The client UUID makes
 * replay idempotent. Rounds reference no student/FK, so there is no cross-tenant
 * dependency check beyond the tenant-scoped lookup.
 *
 * Per-record ownership: on UPDATE, a non-privileged officer may only overwrite a
 * round they own (existing.officer_id === userId). Without this, any SECURITY
 * officer could overwrite another officer's round by guessing its UUID — the
 * coarse role gate alone does not bind the row to its owner.
 */
export async function upsertSecurityRound(
  prisma: JoinableDbClient,
  audit: AuditService,
  dto: SyncPushSecurityRoundDto,
  userId: string,
  tenantId: string,
  roles?: string[],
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
  const data = {
    checkpoint: dto.checkpoint,
    status: dto.status ?? 'clear',
    notes: dto.notes ?? null,
    officer_id: userId,
    // The on-device patrol time, NOT the sync time — a round logged in a
    // no-signal area must keep its true time or rounds/today and the activity
    // log order by reconnect time. Absent (old clients), the DB default
    // now() applies.
    ...(capturedAt ? { round_time: capturedAt } : {}),
  };

  const existing = await prisma.security_rounds.findFirst({
    where: { id: dto.id, tenant_id: tenantId },
  });
  if (existing) {
    // Per-record ownership: a non-privileged officer may only overwrite their
    // own round (mirrors the online security-ops update rule). A guessed UUID
    // belonging to another officer is rejected, not silently re-owned.
    const privileged = (roles ?? []).some((r) =>
      PRIVILEGED_ROUND_ROLES.includes(r),
    );
    if (!privileged && existing.officer_id !== userId) {
      throw new ForbiddenException('You can only update your own rounds');
    }

    // A payload without a base version is create-shaped. If its client UUID
    // already exists, the original CREATE committed and this is an idempotent
    // replay (typically after its response was lost). Never re-apply those
    // stale create fields over later patrol corrections; real offline edits
    // carry a base version and continue through conflict detection below.
    if (!dto._base_updated_at) {
      return {
        success: true,
        id: existing.id,
        server_updated_at: existing.updated_at.toISOString(),
        created: false,
      };
    }

    assertNoConflict(existing.updated_at, dto._base_updated_at, existing);
    const updatedAt = new Date(
      Math.max(Date.now(), existing.updated_at.getTime() + 1),
    );
    const [u] = await prisma.security_rounds.updateManyAndReturn({
      where: {
        id: existing.id,
        tenant_id: tenantId,
        updated_at: atTimestampVersion(existing.updated_at),
      },
      data: { ...data, updated_at: updatedAt },
    });
    if (!u) {
      const current = await prisma.security_rounds.findFirst({
        where: { id: existing.id, tenant_id: tenantId },
      });
      throwSyncConflict(current ?? existing);
    }
    audit.log({
      tenantId,
      userId,
      action: 'UPDATE',
      resourceType: 'SecurityRound',
      resourceId: existing.id,
      changes: { via: 'offline-sync' },
    });
    return {
      success: true,
      id: existing.id,
      server_updated_at: u.updated_at.toISOString(),
      created: false,
    };
  }

  const c = await prisma.security_rounds.create({
    data: { id: dto.id, tenant_id: tenantId, ...data },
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
