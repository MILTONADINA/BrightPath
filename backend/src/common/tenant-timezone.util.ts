import { PrismaService } from '../prisma/prisma.service';

/**
 * Resolve a tenant's IANA timezone from organizations.timezone (schema default
 * 'Africa/Nairobi'), falling back to 'UTC' when no organization row exists.
 *
 * Use this for any weekday / day-boundary computation. The backend runs on
 * Vercel (UTC), so `new Date().toLocaleDateString('en-US', { weekday })` without
 * a timeZone yields the SERVER day — which near midnight is the wrong day for
 * African tenants (UTC-1..+4) and mis-reports the high-frequency native
 * attendance/timetable workflow. Pass the result as `{ timeZone }`.
 */
export async function resolveTenantTimezone(
  prisma: PrismaService,
  tenantId: string,
): Promise<string> {
  const tenant = await prisma.tenants.findUnique({
    where: { id: tenantId },
    select: { timezone: true },
  });
  return tenant?.timezone || 'UTC';
}
