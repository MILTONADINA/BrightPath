import type { PrismaService } from '../../prisma/prisma.service';
import {
  assertScopeCoversOrganization,
  type ActorOrganizationScope,
} from '../../common/organization-scope.helper';
import {
  assertLearnerBatchAuthority,
  type LearnerBatchActor,
} from './learner-batch-scope.helper';
import type { LearnerBatchOptionsDto } from './dto/learner-batch-options.dto';

/** INV-AUTHZ-046: reference choices, never a general academic-data read. */
export async function readLearnerBatchOptions(
  prisma: PrismaService,
  actor: LearnerBatchActor,
  scope: ActorOrganizationScope,
  organizationId: string,
): Promise<LearnerBatchOptionsDto> {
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
      take: 100,
    }),
    prisma.class_sections.findMany({
      where: { tenant_id: actor.tenantId, classes: school },
      select: {
        id: true,
        name: true,
        grade_level_id: true,
        academic_year_id: true,
        capacity: true,
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      take: 100,
    }),
  ]);
  return {
    academic_years: years.map((year) => ({
      ...year,
      start_date: year.start_date.toISOString().slice(0, 10),
      end_date: year.end_date.toISOString().slice(0, 10),
    })),
    class_sections: sections,
  };
}
