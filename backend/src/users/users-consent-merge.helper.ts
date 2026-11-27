import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * Merge a consent patch into `profiles.consents` in ONE database statement
 * (INV-CONC-001, INV-DATA-006).
 *
 * A read-modify-write of the JSON column (read consents, spread, write the
 * whole object back) lets two concurrent writers each read the same base and
 * drop the other's key. The jsonb `||` operator below is evaluated by Postgres
 * under the row lock, so concurrent patches compose instead of overwriting.
 *
 * Onboarding acceptance timestamps (`terms_accepted_at`,
 * `privacy_accepted_at`, `data_processing_accepted_at`) are first-recorded
 * values: a value already stored on the row is kept over the patch
 * (INV-DATA-006 legal acceptance record). A stored value that is not a JSON
 * object is treated as no keys to preserve.
 *
 * Bound parameters: [patchJson, userId, tenantId, tenantId]. The tenant is
 * bound once per interpolation of the optional predicate; null = no tenant
 * predicate.
 *
 * @returns rows affected (0 when the profile does not exist in scope).
 */
export async function mergeProfileConsents(
  prisma: Pick<PrismaService, '$executeRaw'>,
  args: { userId: string; tenantId?: string; patch: Record<string, unknown> },
): Promise<number> {
  const tenantId = args.tenantId ?? null;
  return prisma.$executeRaw(
    Prisma.sql`
      UPDATE profiles
      SET consents = (
            CASE WHEN jsonb_typeof(consents) = 'object'
                 THEN consents ELSE '{}'::jsonb END
          ) || ${JSON.stringify(args.patch)}::jsonb
          || COALESCE((
            SELECT jsonb_object_agg(kept.key, kept.value)
            FROM jsonb_each(
              CASE WHEN jsonb_typeof(consents) = 'object'
                   THEN consents ELSE '{}'::jsonb END
            ) AS kept(key, value)
            WHERE kept.key IN (
              'terms_accepted_at',
              'privacy_accepted_at',
              'data_processing_accepted_at'
            )
          ), '{}'::jsonb),
          updated_at = now()
      WHERE id = ${args.userId}::uuid
        AND (${tenantId}::uuid IS NULL OR tenant_id = ${tenantId}::uuid)
    `,
  );
}
