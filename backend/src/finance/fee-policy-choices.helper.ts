import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type {
  FeePolicyChoicesQueryDto,
  FeePolicyChoicesResponseDto,
} from './dto/fee-policy-choices.dto';

/**
 * FR-015: the choices of the fee screens, for every school in the caller's
 * grant scope; each row names its school and the screen filters by it. Terms
 * and fee structures are read for a chosen year; terms serve drafting only.
 */
export async function feePolicyChoices(
  db: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  query: FeePolicyChoicesQueryDto,
  drafting: readonly string[],
): Promise<FeePolicyChoicesResponseDto> {
  const held = scope.organizationIds;
  const drafts = held.filter((id) => drafting.includes(id));
  const limit = query.limit ?? 100;
  const take = limit + 1;
  // One position per list, in the order of `lists`; '-' is a list read out.
  const slots = query.cursor?.split('.') ?? [];
  const after = (list: number): { cursor?: { id: string }; skip?: 1 } =>
    slots[list] && slots[list] !== '-'
      ? { cursor: { id: slots[list] }, skip: 1 }
      : {};
  const open = (list: number) => slots[list] !== '-';
  const year = query.academic_year_id
    ? { academic_year_id: query.academic_year_id }
    : {};
  const own = [{ organization_id: null }, { organization_id: { in: drafts } }];
  const [schools, tenant, academicYears, terms, grades, structures, items] =
    await Promise.all([
      !open(0)
        ? []
        : db.organizations.findMany({
            where: { tenant_id: tenantId, id: { in: held } },
            select: { id: true, name: true },
            orderBy: [{ name: 'asc' }, { id: 'asc' }],
            take,
            ...after(0),
          }),
      db.tenants.findUnique({
        where: { id: tenantId },
        select: { currency: true },
      }),
      !open(1)
        ? []
        : db.academic_years.findMany({
            where: { tenant_id: tenantId },
            select: { id: true, name: true },
            orderBy: [{ start_date: 'desc' }, { id: 'asc' }],
            take,
            ...after(1),
          }),
      open(2) && drafts.length && query.academic_year_id
        ? db.terms.findMany({
            where: {
              tenant_id: tenantId,
              ...year,
              retired_at: null,
              OR: [
                { source_calendar_organization_id: null },
                { source_calendar_organization_id: { in: drafts } },
              ],
            },
            select: {
              id: true,
              name: true,
              academic_year_id: true,
              source_calendar_organization_id: true,
            },
            orderBy: [{ start_date: 'desc' }, { id: 'asc' }],
            take,
            ...after(2),
          })
        : [],
      open(3) && drafts.length
        ? db.grade_levels.findMany({
            where: { tenant_id: tenantId, is_active: true, OR: own },
            select: { id: true, name: true, organization_id: true },
            orderBy: [{ level: 'asc' }, { id: 'asc' }],
            take,
            ...after(3),
          })
        : [],
      open(4) && drafts.length && query.academic_year_id
        ? db.fee_structures.findMany({
            where: { tenant_id: tenantId, ...year, deleted_at: null, OR: own },
            select: {
              id: true,
              name: true,
              organization_id: true,
              category: true,
              academic_year_id: true,
              grade_level_id: true,
              is_active: true,
              grade_levels: { select: { name: true } },
            },
            orderBy: [{ name: 'asc' }, { id: 'asc' }],
            take,
            ...after(4),
          })
        : [],
      open(5) && drafts.length && query.academic_year_id
        ? db.finance_fee_items.findMany({
            where: {
              tenant_id: tenantId,
              organization_id: { in: drafts },
              ...year,
              status: 'current',
            },
            select: {
              id: true,
              name: true,
              organization_id: true,
              category: true,
              academic_year_id: true,
              cohort_grade_level_id: true,
            },
            orderBy: [{ name: 'asc' }, { id: 'asc' }],
            take,
            ...after(5),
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
              OR: own,
            },
            select: { id: true, name: true },
            take,
          })
        ).map((grade) => [grade.id, grade.name])
      : [],
  );
  const schoolNames = new Map(
    (
      await db.organizations.findMany({
        where: { tenant_id: tenantId, id: { in: held } },
        select: { id: true, name: true },
        take: held.length,
      })
    ).map((row) => [row.id, row.name]),
  );
  const ofSchool = (organizationId: string | null) => ({
    organization_id: organizationId,
    school_name: organizationId
      ? (schoolNames.get(organizationId) ?? null)
      : null,
  });
  const more = lists.some((list) => list.length > limit);
  return {
    pagination: 'LIVE_KEYSET',
    has_more: more,
    next_cursor: more
      ? lists
          .map((list) => (list.length > limit ? list[limit - 1].id : '-'))
          .join('.')
      : null,
    schools: page(schools).map((s) => ({
      ...s,
      currency: tenant?.currency ?? null,
    })),
    academic_years: page(academicYears),
    terms: page(terms).map(({ source_calendar_organization_id, ...term }) => ({
      ...term,
      ...ofSchool(source_calendar_organization_id),
    })),
    grade_levels: page(grades).map((grade) => ({
      ...grade,
      ...ofSchool(grade.organization_id),
    })),
    fee_items: page(items).map(({ cohort_grade_level_id, ...item }) => ({
      ...item,
      ...ofSchool(item.organization_id),
      grade_level_id: cohort_grade_level_id,
      grade_name: gradeNames.get(cohort_grade_level_id) ?? null,
    })),
    fee_structures: page(structures).map(({ grade_levels, ...structure }) => ({
      ...structure,
      ...ofSchool(structure.organization_id),
      grade_name: grade_levels?.name ?? null,
    })),
  };
}
