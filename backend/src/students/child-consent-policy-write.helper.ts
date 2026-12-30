import type { Prisma } from '@prisma/client';
import { mergeJsonbColumn } from '../common/jsonb-merge.util';
import { CHILD_CONSENT_SETTING_CATEGORY } from './child-consent-policy.types';

/**
 * Persist a child-consent policy change and its audit row on one transaction
 * client (students-20): the policy is a privileged configuration whose change
 * decides what personal data of minors the tenant may hold, so a change that
 * cannot be audited must not commit. `changes` carries the policy keys and
 * their new values; they are configuration, never personal data.
 */
export async function writeChildConsentPolicy(
  tx: Prisma.TransactionClient,
  params: {
    tenantId: string;
    actorUserId: string;
    patch: Record<string, unknown>;
  },
): Promise<void> {
  const { tenantId, actorUserId, patch } = params;
  const existing = await tx.tenant_settings.findFirst({
    where: {
      tenant_id: tenantId,
      setting_category: CHILD_CONSENT_SETTING_CATEGORY,
    },
    select: { id: true },
  });
  let settingId: string;
  if (existing) {
    // Merge ONLY the changed policy keys atomically so a concurrent save of a
    // different key is preserved rather than clobbered by a stale whole-column
    // read-modify-write.
    await mergeJsonbColumn(tx, {
      table: 'tenant_settings',
      column: 'settings',
      id: existing.id,
      tenantId,
      settingCategory: CHILD_CONSENT_SETTING_CATEGORY,
      patch,
    });
    settingId = existing.id;
  } else {
    const created = await tx.tenant_settings.create({
      data: {
        tenant_id: tenantId,
        setting_category: CHILD_CONSENT_SETTING_CATEGORY,
        settings: patch as Prisma.InputJsonValue,
      },
    });
    settingId = created.id;
  }
  await tx.audit_logs.create({
    data: {
      tenant_id: tenantId,
      user_id: actorUserId,
      action: 'UPDATE',
      resource_type: 'ChildConsentPolicy',
      resource_id: settingId,
      changes: {
        fields: Object.keys(patch),
        values: patch,
      } as Prisma.InputJsonValue,
      status: 'success',
    },
  });
}
