import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRubricDto } from './dto/create-rubric.dto';
import { UpdateRubricDto } from './dto/update-rubric.dto';

/**
 * RubricsWriteService — create/update for grading rubrics. Split out of
 * RubricsService to respect the 200-line god-file limit. The Prisma DB role
 * bypasses RLS, so every write is tenant-stamped and tenant-scoped in code.
 */
@Injectable()
export class RubricsWriteService {
  constructor(private readonly prisma: PrismaService) {}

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
   * Create a grading rubric with its nested criteria and levels in one
   * transaction. The portal sends criterion/level `points`+`sort_order`, which
   * map to max_points/order_index. All rows are tenant-stamped.
   */
  async create(dto: CreateRubricDto, userId: string): Promise<{ id: string }> {
    const tenantId = await this.resolveTenantId(userId);

    return this.prisma.$transaction(async (tx) => {
      const rubric = await tx.grading_rubrics.create({
        data: {
          tenant_id: tenantId,
          name: dto.name,
          description: dto.description ?? null,
          max_points: dto.max_points,
          is_template: dto.is_template ?? false,
          created_by: userId || null,
          criteria: [],
        },
        select: { id: true },
      });

      for (const criterion of dto.criteria ?? []) {
        const created = await tx.rubric_criteria.create({
          data: {
            tenant_id: tenantId,
            rubric_id: rubric.id,
            name: criterion.name,
            description: criterion.description ?? null,
            max_points: criterion.points,
            order_index: criterion.sort_order,
          },
          select: { id: true },
        });

        for (const level of criterion.levels ?? []) {
          await tx.rubric_levels.create({
            data: {
              tenant_id: tenantId,
              criteria_id: created.id,
              name: level.name,
              description: level.description ?? null,
              points: level.points,
              order_index: level.sort_order,
            },
          });
        }
      }

      return { id: rubric.id };
    });
  }

  /**
   * Patch a rubric's metadata (name/description/max_points/is_template),
   * tenant-scoped via a findFirst-404 guard. `is_active` is NOT updatable: the
   * table has no is_active column yet (owner-gated migration).
   */
  async update(
    id: string,
    dto: UpdateRubricDto,
    userId: string,
  ): Promise<{ id: string }> {
    const tenantId = await this.resolveTenantId(userId);

    const existing = await this.prisma.grading_rubrics.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Grading rubric not found');
    }

    await this.prisma.grading_rubrics.update({
      where: { id, tenant_id: tenantId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.max_points !== undefined ? { max_points: dto.max_points } : {}),
        ...(dto.is_template !== undefined
          ? { is_template: dto.is_template }
          : {}),
        updated_at: new Date(),
      },
    });

    return { id };
  }
}
