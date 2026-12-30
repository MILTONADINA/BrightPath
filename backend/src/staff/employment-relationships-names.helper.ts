import { staffRowNames } from '../boarding/assignment-names.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { isoDateString } from './employment-relationships.helper';

/** The allowlisted columns of one employment, dates as `YYYY-MM-DD`. */
export function employmentView(row: {
  id: string;
  organization_id: string;
  status: string;
  effective_from: Date;
  effective_to: Date | null;
}) {
  return {
    id: row.id,
    organization_id: row.organization_id,
    status: row.status,
    effective_from: isoDateString(row.effective_from),
    effective_to: isoDateString(row.effective_to),
  };
}

/**
 * AS-HA-AC12: the staff name of each employment on one page, keyed by
 * employment id. A staff row counts only in the employment's own school.
 */
export async function employmentListNames(
  prisma: PrismaService,
  tenantId: string,
  page: readonly {
    id: string;
    organization_id: string;
    staff_id: string;
  }[],
): Promise<Map<string, string>> {
  if (page.length === 0) return new Map();
  const staff = await prisma.staff.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: { in: [...new Set(page.map((r) => r.organization_id))] },
      id: { in: [...new Set(page.map((r) => r.staff_id))] },
    },
    select: {
      id: true,
      organization_id: true,
      user_id: true,
      staff_number: true,
    },
    take: page.length,
  });
  const names = await staffRowNames(prisma, { tenantId }, staff);
  const school = new Map(staff.map((row) => [row.id, row.organization_id]));
  return new Map(
    page.flatMap((row) => {
      const name = names.get(row.staff_id);
      return name && school.get(row.staff_id) === row.organization_id
        ? [[row.id, name] as const]
        : [];
    }),
  );
}
