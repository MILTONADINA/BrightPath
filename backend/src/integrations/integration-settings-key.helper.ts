import { PrismaService } from '../prisma/prisma.service';

/** Delegate surface these lookups need — satisfied by PrismaService or a tx. */
type IntegrationSettingsClient = Pick<PrismaService, 'integration_settings'>;

/**
 * Resolve the integration_settings row for a tenant's integration.
 *
 * There are TWO keys in play, and both are load-bearing:
 *
 *   live database   UNIQUE (tenant_id, integration_type, provider)
 *   schema.prisma   @@unique([tenant_id, integration_type])
 *
 * 20260817025000_w008_single_integration_setting.sql collapses the live index
 * to the two-column form — a tenant has ONE email integration and ONE SMS
 * integration, with `provider` a mutable attribute — but it is UNAPPLIED. So
 * until it lands a tenant can legitimately hold two rows for one type.
 *
 * Keying on two columns alone is therefore wrong TODAY: `findFirst` with no
 * `orderBy` would pick one of those rows arbitrarily, and re-stamping its
 * provider could collide with the sibling row and raise P2002. Keying on three
 * is wrong AFTER the migration: switching a tenant from one SMS provider to
 * another would insert a SECOND row instead of updating the first, which is the
 * duplicate state W008 exists to clean up.
 *
 * Matching the requested provider first and falling back to a deterministically
 * ordered lookup on (tenant, type) is correct under both regimes.
 */
export async function findIntegrationSetting<T>(
  prisma: IntegrationSettingsClient,
  tenantId: string,
  integrationType: string,
  provider: string,
  idOnly = false,
): Promise<T | null> {
  // Two explicit call shapes rather than a spread of optional args: Prisma's
  // findFirst is overloaded on the presence of `select`, and a conditional
  // spread collapses to a union it cannot resolve (ts-jest is transpile-only,
  // so that only shows up in tsc, not in the tests).
  const exact = idOnly
    ? await prisma.integration_settings.findFirst({
        where: {
          tenant_id: tenantId,
          integration_type: integrationType,
          provider,
        },
        select: { id: true },
      })
    : await prisma.integration_settings.findFirst({
        where: {
          tenant_id: tenantId,
          integration_type: integrationType,
          provider,
        },
      });
  if (exact) return exact as T;

  // Deterministic: the same call must always resolve the same row while
  // duplicate rows for one type can still exist.
  const orderBy = [
    { updated_at: 'desc' as const },
    { created_at: 'desc' as const },
    { id: 'desc' as const },
  ];
  const fallback = idOnly
    ? await prisma.integration_settings.findFirst({
        where: { tenant_id: tenantId, integration_type: integrationType },
        orderBy,
        select: { id: true },
      })
    : await prisma.integration_settings.findFirst({
        where: { tenant_id: tenantId, integration_type: integrationType },
        orderBy,
      });
  return (fallback ?? null) as T | null;
}
