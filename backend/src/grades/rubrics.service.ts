import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertRubricHasNoScores } from './rubric-delete-guard';

/**
 * RubricsService — backs GET /rubrics and GET /rubrics/:id.
 *
 * The grading_rubrics / rubric_criteria / rubric_levels tables exist; this
 * queries them tenant-scoped. There is NO is_active column yet (owner-gated
 * migration), so the `activeOnly` filter is accepted but inert for now.
 */
@Injectable()
export class RubricsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * List the caller-tenant's grading rubrics, newest first. `activeOnly` is
   * accepted for forward-compat but inert: grading_rubrics has no is_active
   * column yet (owner-gated migration), so it cannot narrow the result set.
   */
  listRubrics(tenantId: string, _activeOnly?: boolean) {
    return this.prisma.grading_rubrics.findMany({
      where: { tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  /**
   * Fetch one rubric with its nested criteria (each with their levels), both
   * ordered by order_index. Tenant-scoped via findFirst-404. Shaped as
   * { ...rubric, criteria: [{ ...criterion, levels: [...] }] } (RubricWithDetails).
   */
  async getRubricDetails(id: string, userId: string) {
    const tenantId = await this.resolveTenantId(userId);

    const rubric = await this.prisma.grading_rubrics.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!rubric) {
      throw new NotFoundException('Grading rubric not found');
    }

    const criteria = await this.prisma.rubric_criteria.findMany({
      // prisma-scan-allow-unbounded: a rubric's full criteria set must render;
      // a cap would drop authored rows from the detail view.
      where: { rubric_id: id, tenant_id: tenantId },
      orderBy: { order_index: 'asc' },
    });

    // R72-16: fetch ALL levels for this rubric's criteria in ONE query instead
    // of a findMany per criterion (was N round trips), then group in memory.
    const criteriaIds = criteria.map((c) => c.id);
    const allLevels = criteriaIds.length
      ? await this.prisma.rubric_levels.findMany({
          // prisma-scan-allow-unbounded: bounded by this rubric's criteria ids.
          where: { criteria_id: { in: criteriaIds }, tenant_id: tenantId },
          orderBy: { order_index: 'asc' },
        })
      : [];
    const levelsByCriteria = new Map<string, typeof allLevels>();
    for (const lvl of allLevels) {
      const arr = levelsByCriteria.get(lvl.criteria_id) ?? [];
      arr.push(lvl);
      levelsByCriteria.set(lvl.criteria_id, arr);
    }
    const criteriaWithLevels = criteria.map((criterion) => ({
      ...criterion,
      levels: levelsByCriteria.get(criterion.id) ?? [],
    }));

    return { ...rubric, criteria: criteriaWithLevels };
  }

  /** Resolve the caller's tenant from their user id (req.user.sub). */
  private async resolveTenantId(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new BadRequestException(
        'User not found or not associated with a tenant',
      );
    }
    return profile.tenant_id;
  }

  /**
   * Delete a grading rubric scoped to the caller's tenant. `grading_rubrics`
   * has no `deleted_at` column, so this is a hard delete that cascades to the
   * rubric's criteria and their levels. REFUSES with 409 when any student
   * rubric score references those criteria — that is marking, not config.
   */
  async remove(
    id: string,
    userId: string,
  ): Promise<{ id: string; deleted: true }> {
    const tenantId = await this.resolveTenantId(userId);

    const rubric = await this.prisma.grading_rubrics.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!rubric) {
      throw new NotFoundException('Grading rubric not found');
    }

    await this.prisma.$transaction(async (tx) => {
      const criteria = await tx.rubric_criteria.findMany({
        // prisma-scan-allow-unbounded: must enumerate ALL criteria of this one
        // rubric to cascade-delete their scores/levels; a cap would orphan rows.
        where: { rubric_id: id, tenant_id: tenantId },
        select: { id: true },
      });
      const criteriaIds = criteria.map((c) => c.id);

      // Refuse rather than cascade: the scores are student work and the live
      // FK is ON DELETE NO ACTION. Inside the transaction, after the criteria
      // are read, so a score written concurrently is still seen.
      await assertRubricHasNoScores(tx, criteriaIds, tenantId);

      if (criteriaIds.length > 0) {
        // Levels are authored configuration, not marking — they go with the
        // rubric.
        await tx.rubric_levels.deleteMany({
          where: { criteria_id: { in: criteriaIds }, tenant_id: tenantId },
        });
      }

      await tx.rubric_criteria.deleteMany({
        where: { rubric_id: id, tenant_id: tenantId },
      });
      await tx.grading_rubrics.deleteMany({
        where: { id, tenant_id: tenantId },
      });
    });

    return { id, deleted: true };
  }
}
