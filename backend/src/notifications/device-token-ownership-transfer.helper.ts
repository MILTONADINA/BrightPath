import { Prisma } from '@prisma/client';

interface DeviceTokenOwnerRow {
  id: string;
  tenant_id: string;
  setting_category: string;
}

/**
 * Remove one physical token from every other account, including accounts in a
 * different tenant. The discovery is keyed by the global device identifier;
 * every mutation repeats the discovered row's own tenant predicate.
 */
export async function evictDeviceTokenFromOtherUsers(
  tx: Prisma.TransactionClient,
  token: string,
  ownCategory: string,
): Promise<void> {
  const tokenJson = `[{"token":${JSON.stringify(token)}}]`;
  const owners = await tx.$queryRaw<DeviceTokenOwnerRow[]>(Prisma.sql`
    SELECT id, tenant_id, setting_category
      FROM tenant_settings
     WHERE setting_category LIKE 'device_tokens_%'
       AND setting_category <> ${ownCategory}
       AND settings->'tokens' @> ${tokenJson}::jsonb
  `);

  for (const owner of owners) {
    await tx.$executeRaw(Prisma.sql`
      UPDATE tenant_settings
      SET settings = jsonb_set(
            COALESCE(settings, '{}'::jsonb),
            '{tokens}'::text[],
            (
              SELECT COALESCE(
                       jsonb_agg(e.value ORDER BY e.ordinality ASC),
                       '[]'::jsonb
                     )
              FROM jsonb_array_elements(
                     COALESCE(settings->'tokens', '[]'::jsonb)
                   ) WITH ORDINALITY AS e(value, ordinality)
              WHERE e.value->>'token' IS DISTINCT FROM ${token}
            ),
            true
          ),
          updated_at = now()
      WHERE id = ${owner.id}::uuid
        AND tenant_id = ${owner.tenant_id}::uuid
        AND setting_category = ${owner.setting_category}
        AND settings->'tokens' @> ${tokenJson}::jsonb
    `);
  }
}
