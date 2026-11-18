import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  reservedTenantSettingsKeys,
  reservedTenantSettingsMessage,
} from './tenant-settings-reserved-keys.helper';

/**
 * The FIXED set of top-level `tenants.settings` sub-keys that writers are
 * allowed to merge atomically. The jsonb path element is built from this
 * whitelist ONLY — a caller can never inject an arbitrary path — so the raw
 * statement is safe even though the value/tenant are bound parameters.
 */
export const TENANT_SETTINGS_KEYS = [
  'taxConfig',
  'calendar',
  'config',
  'translations',
] as const;

export type TenantSettingsKey = (typeof TENANT_SETTINGS_KEYS)[number];

/**
 * Atomically set ONE whitelisted sub-key of `tenants.settings` in a single
 * `jsonb_set` UPDATE.
 *
 * Previously every writer did an unsynchronized read-modify-write of the whole
 * JSONB column (findUnique settings -> mutate one sub-key in JS ->
 * update({ settings: wholeBlob })). Because Prisma emits
 * `UPDATE tenants SET settings = $fullBlob`, two concurrent saves to DIFFERENT
 * sub-keys (e.g. taxConfig vs calendar) would clobber each other and one write
 * was silently lost. Merging with `jsonb_set` against the CURRENT column value
 * touches only the target sub-key, so concurrent writers to other sub-keys are
 * preserved — the lost-update disappears.
 *
 * SAFETY: `key` is whitelisted against {@link TENANT_SETTINGS_KEYS} (throws on
 * anything else) before the path is built; the value is bound as a parameter
 * (`JSON.stringify(value)::jsonb`) and `tenantId` is bound as `::uuid`.
 *
 * @returns the number of rows affected (0 when the tenant does not exist).
 */
export async function setTenantSettingsKey(
  prisma: PrismaService,
  tenantId: string,
  key: TenantSettingsKey,
  value: unknown,
): Promise<number> {
  if (!TENANT_SETTINGS_KEYS.includes(key)) {
    throw new Error(`Illegal tenant settings key: ${String(key)}`);
  }
  // `key` is now a validated literal — the array-literal string is derived
  // solely from the whitelist and bound as a `::text[]` parameter.
  const path = `{${key}}`;
  return prisma.$executeRaw(
    Prisma.sql`
      UPDATE tenants
      SET settings = jsonb_set(
            COALESCE(settings, '{}'::jsonb),
            ${path}::text[],
            ${JSON.stringify(value)}::jsonb,
            true
          ),
          updated_at = now()
      WHERE id = ${tenantId}::uuid
    `,
  );
}

/**
 * Atomically APPEND one element to a whitelisted `tenants.settings` array
 * sub-key (e.g. `translations`) in a single UPDATE, concatenating onto the
 * CURRENT column value with the jsonb `||` operator.
 *
 * Previously the writer read the whole array into JS, `push`ed, and wrote the
 * WHOLE array back via {@link setTenantSettingsKey} — so two concurrent appends
 * both read `[A]`, wrote `[A,B]`/`[A,C]`, and the second overwrote the first
 * (one override silently lost). Appending against the live column value inside
 * the DB preserves any sibling a concurrent transaction just added.
 *
 * SAFETY: `key` is whitelisted against {@link TENANT_SETTINGS_KEYS}; `item` is
 * bound as a parameter (`JSON.stringify(item)::jsonb`) and `tenantId` as `::uuid`.
 *
 * @returns rows affected (0 when the tenant does not exist).
 */
export async function appendTenantSettingsArrayItem(
  prisma: PrismaService,
  tenantId: string,
  key: TenantSettingsKey,
  item: unknown,
): Promise<number> {
  if (!TENANT_SETTINGS_KEYS.includes(key)) {
    throw new Error(`Illegal tenant settings key: ${String(key)}`);
  }
  const path = `{${key}}`;
  return prisma.$executeRaw(
    Prisma.sql`
      UPDATE tenants
      SET settings = jsonb_set(
            COALESCE(settings, '{}'::jsonb),
            ${path}::text[],
            COALESCE(settings #> ${path}::text[], '[]'::jsonb)
              || ${JSON.stringify(item)}::jsonb,
            true
          ),
          updated_at = now()
      WHERE id = ${tenantId}::uuid
    `,
  );
}

/**
 * Atomically PATCH the element whose `id` matches `itemId` inside a whitelisted
 * `tenants.settings` array sub-key, merging `patch` into that element only
 * (`elem || patch`) while every sibling is copied through unchanged — all in a
 * single UPDATE that reads the LIVE column value.
 *
 * Replaces the whole-array read-modify-write in the update path, which dropped
 * any sibling a concurrent transaction appended between the JS read and write.
 * Non-matching elements are preserved by `jsonb_agg` over the current array.
 *
 * SAFETY: `key` is whitelisted; `itemId` and `patch`
 * (`JSON.stringify(patch)::jsonb`) are bound parameters; `tenantId` is `::uuid`.
 *
 * @returns rows affected (0 when the tenant does not exist).
 */
export async function patchTenantSettingsArrayItem(
  prisma: PrismaService,
  tenantId: string,
  key: TenantSettingsKey,
  itemId: string,
  patch: Record<string, unknown>,
): Promise<number> {
  if (!TENANT_SETTINGS_KEYS.includes(key)) {
    throw new Error(`Illegal tenant settings key: ${String(key)}`);
  }
  const path = `{${key}}`;
  return prisma.$executeRaw(
    Prisma.sql`
      UPDATE tenants
      SET settings = jsonb_set(
            COALESCE(settings, '{}'::jsonb),
            ${path}::text[],
            COALESCE((
              SELECT jsonb_agg(
                CASE WHEN elem->>'id' = ${itemId}
                     THEN elem || ${JSON.stringify(patch)}::jsonb
                     ELSE elem END
              )
              FROM jsonb_array_elements(
                COALESCE(settings #> ${path}::text[], '[]'::jsonb)
              ) AS elem
            ), '[]'::jsonb),
            true
          ),
          updated_at = now()
      WHERE id = ${tenantId}::uuid
    `,
  );
}

/**
 * Atomically set ONE feature flag in `tenants.features` via `jsonb_set` in a
 * single UPDATE. Replaces the per-tenant read-modify-write of the whole
 * `features` blob (which lost concurrent writes to OTHER flags). The flag name
 * is bound as a parameter inside `ARRAY[...]` (never interpolated), so it is
 * injection-safe for arbitrary admin-supplied feature keys.
 *
 * @returns rows affected (0 when the tenant does not exist).
 */
export async function setTenantFeatureFlag(
  prisma: PrismaService,
  tenantId: string,
  feature: string,
  enabled: boolean,
): Promise<number> {
  return prisma.$executeRaw(
    Prisma.sql`
      UPDATE tenants
      SET features = jsonb_set(
            COALESCE(features, '{}'::jsonb),
            ARRAY[${feature}]::text[],
            ${JSON.stringify(enabled)}::jsonb,
            true
          ),
          updated_at = now()
      WHERE id = ${tenantId}::uuid
    `,
  );
}

/**
 * Atomically shallow-merge a patch into the TOP LEVEL of `tenants.settings`
 * using the jsonb concat operator (`||`, right operand wins per key) in a
 * single UPDATE. Used by the localization writer, whose semantics are a
 * top-level `{ ...current, ...patch }` merge rather than a single sub-key set.
 *
 * The patch is bound as a parameter (`JSON.stringify(patch)::jsonb`) and
 * `tenantId` as `::uuid`. Scalar columns (timezone/currency) are updated
 * separately by the caller.
 *
 * @returns the number of rows affected (0 when the tenant does not exist).
 */
export async function mergeTenantSettings(
  prisma: Pick<PrismaService, '$executeRaw'>,
  tenantId: string,
  patch: Record<string, unknown>,
): Promise<number> {
  const reserved = reservedTenantSettingsKeys(patch);
  if (reserved.length > 0) {
    throw new BadRequestException(reservedTenantSettingsMessage(reserved));
  }
  return prisma.$executeRaw(
    Prisma.sql`
      UPDATE tenants
      SET settings = COALESCE(settings, '{}'::jsonb) || ${JSON.stringify(
        patch,
      )}::jsonb,
          updated_at = now()
      WHERE id = ${tenantId}::uuid
    `,
  );
}
