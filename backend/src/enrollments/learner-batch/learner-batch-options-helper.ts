import type { PrismaService } from '../../prisma/prisma.service';
import {
  assertScopeCoversOrganization,
  type ActorOrganizationScope,
} from '../../common/organization-scope.helper';
import {
  assertLearnerBatchAuthority,
  type LearnerBatchActor,
} from './learner-batch-scope.helper';
import type {
  LearnerBatchOptionsDto,
  LearnerBatchOptionsQueryDto,
} from './dto/learner-batch-options.dto';

const OPTION_LIMIT = 100;

/** INV-AUTHZ-046: reference choices, never a general academic-data read. */
export async function readLearnerBatchOptions(
  prisma: PrismaService,
  actor: LearnerBatchActor,
  scope: ActorOrganizationScope,
  query: LearnerBatchOptionsQueryDto,
): Promise<LearnerBatchOptionsDto> {
  const organizationId = query.organization_id;
  assertScopeCoversOrganization(scope, organizationId, 'that school');
  await assertLearnerBatchAuthority(prisma, actor, organizationId);
  // Neither model has organization_id. Their classes relation supplies the
  // explicit school predicate; tenant-wide/unassociated rows are not disclosed.
  const school = { tenant_id: actor.tenantId, organization_id: organizationId };
  const [years, sections] = await Promise.all([
    prisma.academic_years.findMany({
      where: { tenant_id: actor.tenantId, classes: { some: school } },
      select: {
        id: true,
        name: true,
        start_date: true,
        end_date: true,
        is_current: true,
      },
      orderBy: [{ start_date: 'desc' }, { id: 'asc' }],
      take: OPTION_LIMIT + 1,
    }),
    prisma.class_sections.findMany({
      // Exactly the sections batch validation accepts (loadValidTargets):
      // active, in this school, in the chosen period or period-independent.
      where: {
        tenant_id: actor.tenantId,
        classes: school,
        is_active: true,
        ...(query.academic_year_id
          ? {
              OR: [
                { academic_year_id: query.academic_year_id },
                { academic_year_id: null },
              ],
            }
          : {}),
      },
      ...(query.sections_after
        ? { cursor: { id: query.sections_after }, skip: 1 }
        : {}),
      select: {
        id: true,
        name: true,
        grade_level_id: true,
        academic_year_id: true,
        capacity: true,
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      take: OPTION_LIMIT + 1,
    }),
  ]);
  return {
    academic_years_truncated: years.length > OPTION_LIMIT,
    class_sections_next_cursor:
      sections.length > OPTION_LIMIT ? sections[OPTION_LIMIT - 1].id : null,
    academic_years: years.slice(0, OPTION_LIMIT).map((year) => ({
      ...year,
      start_date: year.start_date.toISOString().slice(0, 10),
      end_date: year.end_date.toISOString().slice(0, 10),
    })),
    class_sections: sections.slice(0, OPTION_LIMIT),
  };
}
