import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * R9-01-sib tenant guard for the timetable create path.
 *
 * TimetableService.create stamps the new row's tenant_id from the JWT but writes
 * the CLIENT-supplied academic_year_id / term_id FKs. Prisma bypasses RLS and the
 * DB FK constraint only requires the referenced row to exist in SOME tenant, so
 * without these checks a tenant-A admin could create an in-tenant timetable
 * (tenant A) referencing tenant-B's academic year / term. create() then follows
 * `include:{ academic_years, terms }` with no tenant predicate and leaks the
 * foreign tenant's academic-year name and term name/number/dates. Mirrors
 * assertTimetableEntryFksInTenant / timetable-schedules.assignTeacher's FK
 * validation. Any foreign id 404s the whole create.
 *
 * NB: academic_years / terms have no deleted_at column, so neither FK carries a
 * soft-delete predicate. organization_id is NOT client-supplied (absent from
 * CreateTimetableDto; global forbidNonWhitelisted strips unknown keys) so it is
 * not validated here.
 */
/** Either the create-input or the update-input shape carries the two FK fields. */
type TimetableFks =
  | Pick<Prisma.timetablesUncheckedCreateInput, 'academic_year_id' | 'term_id'>
  | Pick<Prisma.timetablesUncheckedUpdateInput, 'academic_year_id' | 'term_id'>;

/**
 * Coerce a create-or-update FK field (a bare string, a
 * { set: string } update op, or null/undefined) to a plain id, or undefined.
 */
function fkId(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object' && 'set' in value) {
    const { set } = value as { set?: unknown };
    if (typeof set === 'string') return set;
  }
  return undefined;
}

/**
 * Validate that the academic_year_id / term_id supplied on a timetable
 * create OR update belong to `tenantId`. Throws NotFoundException (404) on the
 * first foreign id. Fields left unset (undefined) are skipped.
 */
export async function assertTimetableFksInTenant(
  prisma: PrismaService,
  tenantId: string,
  data: TimetableFks,
): Promise<void> {
  const academicYearId = fkId(data.academic_year_id);
  const termId = fkId(data.term_id);
  const checks: Promise<void>[] = [];

  if (academicYearId) {
    checks.push(
      prisma.academic_years
        .findFirst({
          where: { id: academicYearId, tenant_id: tenantId },
          select: { id: true },
        })
        .then((row) => {
          if (!row) throw new NotFoundException('Academic year not found');
        }),
    );
  }

  if (termId) {
    checks.push(
      prisma.terms
        .findFirst({
          where: { id: termId, tenant_id: tenantId },
          select: { id: true },
        })
        .then((row) => {
          if (!row) throw new NotFoundException('Term not found');
        }),
    );
  }

  await Promise.all(checks);
}
