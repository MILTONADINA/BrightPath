import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { assertNoConflict } from './sync-upsert.helpers';
import { SyncPushSecurityRoundDto } from './dto/sync-push-security-round.dto';
import { SyncUpsertResult } from './sync-upsert.runners';

/**
 * Tenant-scoped, idempotent, last-write-wins upsert of an offline security
 * patrol round. tenant_id + officer_id are server-derived. The client UUID makes
 * replay idempotent. Rounds reference no student/FK, so there is no cross-tenant
 * dependency check beyond the tenant-scoped lookup.
 */
export async function upsertSecurityRound(
  prisma: PrismaService,
  audit: AuditService,
  dto: SyncPushSecurityRoundDto,
  userId: string,
  tenantId: string,
): Promise<SyncUpsertResult> {
  const data = {
    checkpoint: dto.checkpoint,
    status: dto.status ?? 'clear',
    notes: dto.notes ?? null,
    officer_id: userId,
    // The on-device patrol time, NOT the sync time — a round logged in a
    // no-signal area must keep its true time or rounds/today and the activity
    // log order by reconnect time. Absent (old clients), the DB default
    // now() applies.
    ...(dto.round_time ? { round_time: new Date(dto.round_time) } : {}),
  };

  const existing = await prisma.security_rounds.findFirst({
    where: { id: dto.id, tenant_id: tenantId },
  });
  if (existing) {
    assertNoConflict(existing.updated_at, dto._base_updated_at, existing);
    const u = await prisma.security_rounds.update({
      where: { id: existing.id },
      data: { ...data, updated_at: new Date() },
    });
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
