import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

type PreferencesTx = Pick<Prisma.TransactionClient, 'notification_preferences'>;

/**
 * INV-TENANCY-001: the one tenant-bound write of a user's channel toggles.
 * Only a row already owned by `tenantId`, or a legacy NULL-tenant row (claimed
 * here for `tenantId`), is visible. A row bound to another tenant stays
 * invisible: the create then hits the UNIQUE user_id and is refused without
 * exposing or overwriting the foreign row.
 */
export async function upsertTenantBoundChannelPreferences(
  tx: PreferencesTx,
  input: {
    userId: string;
    tenantId: string | null;
    update: Prisma.notification_preferencesUncheckedUpdateInput;
    create: Prisma.notification_preferencesUncheckedCreateInput;
  },
) {
  const { userId, tenantId } = input;
  const existing = await tx.notification_preferences.findFirst({
    where: {
      user_id: userId,
      OR: [{ tenant_id: tenantId }, { tenant_id: null }],
    },
  });
  const owned = existing?.tenant_id === tenantId;
  const legacy =
    tenantId !== null && existing != null && existing.tenant_id == null;
  if (existing && legacy) {
    const claimed = await tx.notification_preferences.updateMany({
      where: { id: existing.id, user_id: userId, tenant_id: null },
      data: { tenant_id: tenantId },
    });
    if (claimed.count !== 1) {
      throw new ForbiddenException(
        'Notification preferences could not be tenant-bound',
      );
    }
  }
  if (existing && (owned || legacy)) {
    return tx.notification_preferences.update({
      where: { id: existing.id, user_id: userId, tenant_id: tenantId },
      data: input.update,
    });
  }
  try {
    return await tx.notification_preferences.create({
      data: { ...input.create, user_id: userId, tenant_id: tenantId },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ForbiddenException('Notification preferences are out of scope');
    }
    throw error;
  }
}
