import type { PrismaService } from '../prisma/prisma.service';

/** Display names of staff records of one school, for lists that show no raw id. */
export async function staffNames(
  db: Pick<PrismaService, 'staff'>,
  tenantId: string,
  organizationId: string,
  staffIds: string[],
): Promise<(id: string) => string> {
  const rows = staffIds.length
    ? await db.staff.findMany({
        where: {
          tenant_id: tenantId,
          organization_id: organizationId,
          id: { in: [...new Set(staffIds)] },
        },
        select: {
          id: true,
          users: { select: { first_name: true, last_name: true } },
        },
        take: 200,
      })
    : [];
  const names = new Map(
    rows.map((row) => [
      row.id,
      [row.users?.first_name, row.users?.last_name]
        .filter(Boolean)
        .join(' ')
        .trim(),
    ]),
  );
  return (id: string) => names.get(id) || 'Unnamed';
}
