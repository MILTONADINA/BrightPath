import type { Prisma } from '@prisma/client';

/** Semester numbering is tenant-wide; only the publication link assigns a school. */
export async function schoolSemester(
  tx: Pick<Prisma.TransactionClient, 'tertiary_semester_links'>,
  tenant_id: string,
  organization_id: string | null | undefined,
  semester_id: string | undefined,
): Promise<boolean> {
  if (!tenant_id || !organization_id || !semester_id) return false;
  return Boolean(
    await tx.tertiary_semester_links.findFirst({
      where: { tenant_id, organization_id, semester_id },
      select: { semester_id: true },
    }),
  );
}
