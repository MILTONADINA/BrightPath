import type { PrismaService } from '../../prisma/prisma.service';

/**
 * Who drafted: the staff name, at the given schools of the tenant only. A
 * drafter with no staff row there is left unnamed.
 */
export async function drafterNames(
  prisma: PrismaService,
  tenantId: string,
  schoolIds: readonly string[],
  userIds: readonly string[],
): Promise<Map<string, string>> {
  const wanted = [...new Set(userIds)];
  if (wanted.length === 0) return new Map();
  const rows = await prisma.staff.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: { in: [...schoolIds] },
      user_id: { in: wanted },
    },
    select: {
      user_id: true,
      users: { select: { first_name: true, last_name: true } },
    },
    orderBy: { id: 'asc' },
    take: wanted.length * Math.max(schoolIds.length, 1),
  });
  return new Map(
    rows.flatMap((row) => {
      const name = [row.users?.first_name, row.users?.last_name]
        .filter(Boolean)
        .join(' ');
      return name ? [[row.user_id, name] as const] : [];
    }),
  );
}
