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
  const skip = ((query.page ?? 1) - 1) * limit;
  const year = query.academic_year_id
    ? { academic_year_id: query.academic_year_id }
    : {};
  const own = [{ organization_id: null }, { organization_id: school }];
  const [schools, tenant, academicYears, terms, grades, structures, items] =
    await Promise.all([
      db.organizations.findMany({
        where: { tenant_id: tenantId, id: { in: held } },
        select: { id: true, name: true },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        take,
        skip,
      }),
      db.tenants.findUnique({
        where: { id: tenantId },
        select: { currency: true },
      }),
      db.academic_years.findMany({
        where: { tenant_id: tenantId },
        select: { id: true, name: true },
        orderBy: [{ start_date: 'desc' }, { id: 'asc' }],
        take,
        skip,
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
            skip,
          })
        : [],
      school
        ? db.grade_levels.findMany({
            where: { tenant_id: tenantId, is_active: true, OR: own },
            select: { id: true, name: true },
            orderBy: [{ level: 'asc' }, { id: 'asc' }],
            take,
            skip,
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
            skip,
          })
        : [],
      school && drafts && query.academic_year_id
        ? db.finance_fee_items.findMany({
            where: {
              tenant_id: tenantId,
              organization_id: school,
              ...year,
              status: 'current',
            },
            select: {
              id: true,
              name: true,
              category: true,
              academic_year_id: true,
              cohort_grade_level_id: true,
            },
            orderBy: [{ name: 'asc' }, { id: 'asc' }],
            take,
            skip,
          })
        : [],
    ]);
  const lists = [schools, academicYears, terms, grades, structures, items];
  const page = <T>(rows: T[]) => rows.slice(0, limit);
  // An item names its grade; a grade off this page is read by id.
  const gradeNames = new Map(
    items.length
      ? (
          await db.grade_levels.findMany({
            where: {
              tenant_id: tenantId,
              id: { in: items.map((row) => row.cohort_grade_level_id) },
            },
            select: { id: true, name: true },
            take,
          })
        ).map((grade) => [grade.id, grade.name])
      : [],
  );
  return {
    pagination: 'OFFSET',
    has_more: lists.some((list) => list.length > limit),
    schools: page(schools).map((s) => ({
      ...s,
      currency: tenant?.currency ?? null,
    })),
    academic_years: page(academicYears),
    terms: page(terms),
    grade_levels: page(grades),
    fee_items: page(items).map(({ cohort_grade_level_id, ...item }) => ({
      ...item,
      grade_level_id: cohort_grade_level_id,
      grade_name: gradeNames.get(cohort_grade_level_id) ?? null,
    })),
    fee_structures: page(structures).map(({ grade_levels, ...structure }) => ({
      ...structure,
      grade_name: grade_levels?.name ?? null,
    })),
  };
}
