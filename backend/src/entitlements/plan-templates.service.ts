import { Prisma } from '@prisma/client';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePlanTemplateDto } from './dto/create-plan-template.dto';
import { UpdatePlanTemplateDto } from './dto/update-plan-template.dto';

/**
 * Plan Templates data service.
 * plan_templates is a global pricing catalog (no tenant_id) — mutations are
 * gated to OWNER / PLATFORM_ADMIN at the controller layer.
 */
@Injectable()
export class PlanTemplatesService {
  private readonly logger = new Logger(PlanTemplatesService.name);

  constructor(private readonly prisma: PrismaService) {}

  async findAll(status?: string) {
    try {
      const where: Prisma.plan_templatesWhereInput = {};
      if (status) where.status = status;
      return await this.prisma.plan_templates.findMany({
        where,
        orderBy: { created_at: 'asc' },
        take: 200,
      });
    } catch (error) {
      this.logger.error(
        'findAll failed',
        error instanceof Error ? error.message : error,
      );
      return [];
    }
  }

  async create(data: CreatePlanTemplateDto) {
    // Let prisma errors propagate — the global HttpExceptionFilter +
    // prisma-error.mapper turn them into the correct HTTP status. Swallowing
    // here would emit a false 201 with no row written.
    return this.prisma.plan_templates.create({
      data: {
        name: data.name,
        version: data.version || 1,
        status: data.status || 'draft',
        features: (data.features || {}) as Prisma.InputJsonValue,
        parameters: (data.parameters || {}) as Prisma.InputJsonValue,
        pricing: (data.pricing || {}) as Prisma.InputJsonValue,
      },
    });
  }

  async update(id: string, data: UpdatePlanTemplateDto) {
    const existing = await this.prisma.plan_templates.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Plan template not found');

    const patch: Prisma.plan_templatesUpdateInput = { updated_at: new Date() };
    if (data.name !== undefined) patch.name = data.name;
    if (data.version !== undefined) patch.version = data.version;
    if (data.status !== undefined) patch.status = data.status;
    if (data.features !== undefined)
      patch.features = data.features as Prisma.InputJsonValue;
    if (data.parameters !== undefined)
      patch.parameters = data.parameters as Prisma.InputJsonValue;
    if (data.pricing !== undefined)
      patch.pricing = data.pricing as Prisma.InputJsonValue;

    return this.prisma.plan_templates.update({ where: { id }, data: patch });
  }

  async duplicate(id: string) {
    const source = await this.prisma.plan_templates.findUnique({
      where: { id },
    });
    if (!source) throw new NotFoundException('Plan template not found');

    return this.prisma.plan_templates.create({
      data: {
        name: `${source.name} (Copy)`,
        version: 1,
        status: 'draft',
        features: source.features ?? {},
        parameters: source.parameters ?? {},
        pricing: source.pricing ?? {},
        metadata: source.metadata ?? {},
      },
    });
  }
}
