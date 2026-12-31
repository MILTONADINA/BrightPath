import { UnprocessableEntityException } from '@nestjs/common';
import { financeForbidden } from './finance-refusal';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type {
  FeePolicyChoicesQueryDto,
  FeePolicyChoicesResponseDto,
} from './dto/fee-policy-choices.dto';

/**
 * FR-015: the choices of the fee screens, for one school in the caller's
 * grant scope. Without a school choice, a caller holding several schools gets
 * only the schools and the years. Terms and fee structures are read for a
 * chosen year; terms serve drafting only.
 */
export async function feePolicyChoices(
  db: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  query: FeePolicyChoicesQueryDto,
  drafts: boolean,
): Promise<FeePolicyChoicesResponseDto> {
  const held = scope.organizationIds;
  if (query.organization_id && !held.includes(query.organization_id)) {
    throw financeForbidden(
      'The finance capability for this school is required.',
    );
  }
  const school = query.organization_id ?? (held.length === 1 ? held[0] : null);
  const limit = query.limit ?? 100;
  const take = limit + 1;
  const year = query.academic_year_id
    ? { academic_year_id: query.academic_year_id }
    : {};
  const own = [{ organization_id: null }, { organization_id: school }];
  const [schools, tenant, academicYears, terms, grades, structures] =
    await Promise.all([
      db.organizations.findMany({
        where: { tenant_id: tenantId, id: { in: held } },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
        take,
      }),
      db.tenants.findUnique({
        where: { id: tenantId },
        select: { currency: true },
      }),
      db.academic_years.findMany({
        where: { tenant_id: tenantId },
        select: { id: true, name: true },
        orderBy: { start_date: 'desc' },
        take,
      }),
      school && drafts && query.academic_year_id
        ? db.terms.findMany({
            where: {
              tenant_id: tenantId,
              ...year,
              retired_at: null,
              OR: [
                { source_calendar_organization_id: null },
                { source_calendar_organization_id: school },
              ],
            },
            select: { id: true, name: true, academic_year_id: true },
            orderBy: [{ start_date: 'desc' }, { id: 'asc' }],
            take,
          })
        : [],
      school
        ? db.grade_levels.findMany({
            where: { tenant_id: tenantId, is_active: true, OR: own },
            select: { id: true, name: true },
            orderBy: [{ level: 'asc' }, { id: 'asc' }],
            take,
          })
        : [],
      school && query.academic_year_id
        ? db.fee_structures.findMany({
            where: { tenant_id: tenantId, ...year, deleted_at: null, OR: own },
            select: {
              id: true,
              name: true,
              category: true,
              academic_year_id: true,
              grade_level_id: true,
              is_active: true,
              grade_levels: { select: { name: true } },
            },
            orderBy: [{ name: 'asc' }, { id: 'asc' }],
            take,
          })
        : [],
    ]);
  const lists = [schools, academicYears, terms, grades, structures];
  if (lists.some((list) => list.length > limit)) {
    throw new UnprocessableEntityException(
      'There are more choices than one read holds',
    );
  }
  return {
    pagination: 'STATIC_BOUNDED',
    schools: schools.map((s) => ({ ...s, currency: tenant?.currency ?? null })),
    academic_years: academicYears,
    terms,
    grade_levels: grades,
    fee_structures: structures.map(({ grade_levels, ...structure }) => ({
      ...structure,
      grade_name: grade_levels?.name ?? null,
    })),
  };
}
