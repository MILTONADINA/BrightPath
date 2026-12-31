import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { TertiaryRevokeCapabilityDto } from './dto/tertiary-capability-grant.dto';
import {
  auditTertiary,
  tertiaryNotFound,
  tertiaryStateConflict,
  type TertiaryActor,
} from './tertiary-attendance-decisions.helper';
import {
  databaseNow,
  lifecycleTransaction,
  lockSchool,
} from './tertiary-lifecycle.helper';

export const GRANT_VIEW = {
  id: true,
  user_id: true,
  capability: true,
  granted_by: true,
  granted_at: true,
  expires_at: true,
  revoked_at: true,
  revoked_by: true,
} as const;

/** The public shape of a stored grant: replay keys and digests stay inside. */
export function grantView(row: {
  id: string;
  user_id: string;
  capability: string;
  granted_by: string;
  granted_at: Date;
  expires_at: Date | null;
  revoked_at: Date | null;
  revoked_by: string | null;
}) {
  return {
    id: row.id,
    user_id: row.user_id,
    capability: row.capability,
    granted_by: row.granted_by,
    granted_at: row.granted_at,
    expires_at: row.expires_at,
    revoked_at: row.revoked_at,
    revoked_by: row.revoked_by,
  };
}

/** SL-GRANT: the single permitted change of a grant, under the school lock. */
export function revokeGrant(
  prisma: PrismaService,
  actor: TertiaryActor,
  grantId: string,
  dto: TertiaryRevokeCapabilityDto,
  authorize: (tx: Prisma.TransactionClient) => Promise<void>,
) {
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
  };
  return lifecycleTransaction(prisma, async (tx) => {
    await authorize(tx);
    await lockSchool(tx, actor);
    const grants = tx.tertiary_attendance_capability_grants;
    const replay = await grants.findFirst({
      where: { ...scope, revoke_intent_id: dto.intent_id },
      select: { ...GRANT_VIEW, revocation_reason: true },
    });
    if (replay) {
      if (
        replay.id !== grantId ||
        replay.revocation_reason !== dto.reason ||
        replay.revoked_by !== actor.userId
      )
        throw tertiaryStateConflict('This intent_id was already used');
      return grantView(replay);
    }
    const grant = await grants.findFirst({
      where: { ...scope, id: grantId },
      select: GRANT_VIEW,
    });
    if (!grant) throw tertiaryNotFound();
    const changed = await grants.updateMany({
      where: { id: grantId, ...scope, revoked_at: null },
      data: {
        revoked_at: await databaseNow(tx),
        revoked_by: actor.userId,
        revocation_reason: dto.reason,
        revoke_intent_id: dto.intent_id,
      },
    });
    if (changed.count !== 1)
      throw tertiaryStateConflict('This grant is already revoked');
    await auditTertiary(
      tx,
      actor,
      'tertiary.capability.revoke',
      'tertiary_attendance_capability_grant',
      grantId,
      { user_id: grant.user_id, capability: grant.capability },
    );
    const after = await grants.findFirst({
      where: { ...scope, id: grantId },
      select: GRANT_VIEW,
    });
    if (!after) throw tertiaryNotFound();
    return grantView(after);
  });
}
