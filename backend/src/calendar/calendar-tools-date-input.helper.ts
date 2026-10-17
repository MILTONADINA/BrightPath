import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantCalendarDateInput } from '../common/tenant-timezone.util';

export function resolveCalendarDateRange(
  prisma: PrismaService,
  tenantId: string,
  startDate: string,
  endDate: string,
): Promise<[Date, Date]> {
  return Promise.all([
    resolveTenantCalendarDateInput(prisma, tenantId, startDate),
    resolveTenantCalendarDateInput(prisma, tenantId, endDate),
  ]);
}

export async function resolveAcademicCalendarDates(
  prisma: PrismaService,
  tenantId: string,
  input: {
    startDate: string;
    endDate: string;
    terms?: Array<{ name: string; startDate: string; endDate: string }>;
  },
) {
  const [startDate, endDate] = await resolveCalendarDateRange(
    prisma,
    tenantId,
    input.startDate,
    input.endDate,
  );
  const terms = await Promise.all(
    (input.terms ?? []).map(async (term) => {
      const [termStart, termEnd] = await resolveCalendarDateRange(
        prisma,
        tenantId,
        term.startDate,
        term.endDate,
      );
      return { name: term.name, startDate: termStart, endDate: termEnd };
    }),
  );
  return { startDate, endDate, terms };
}
