import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Grading rubric row shape mirrored from the portal's
 * Database['public']['Tables']['grading_rubrics']['Row'] contract.
 */
export interface GradingRubric {
  id: string;
  tenant_id: string;
  name: string;
  description: string | null;
  max_points: number;
  is_active: boolean;
  is_template: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * RubricsService — backs GET /rubrics.
 *
 * There is no `grading_rubrics` table in the Prisma schema yet, so this
 * returns a well-formed EMPTY list (the exact shape the portal expects)
 * rather than inventing a table/migration. The portal renders its empty
 * state from this. When the table lands, swap the body for a real query.
 */
@Injectable()
export class RubricsService {
  constructor(private readonly prisma: PrismaService) {}

  // eslint-disable-next-line @typescript-eslint/require-await
  async listRubrics(
    _tenantId: string,
    _activeOnly?: boolean,
  ): Promise<GradingRubric[]> {
    return [];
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
   * rubric's criteria, those criteria's levels, and any submission scores.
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

      if (criteriaIds.length > 0) {
        await tx.submission_rubric_scores.deleteMany({
          where: { criteria_id: { in: criteriaIds }, tenant_id: tenantId },
        });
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
