import type { PrismaService } from '../prisma/prisma.service';

/** Resolve the tenant paired with one guarded request or legacy service call. */
export async function resolveFinanceTenant(
  prisma: Pick<PrismaService, 'profiles'>,
  userId: string,
  trustedTenantId?: string,
): Promise<string | null> {
  if (trustedTenantId !== undefined) {
    return trustedTenantId.trim() ? trustedTenantId : null;
  }
  const user = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  return user?.tenant_id ?? null;
}
