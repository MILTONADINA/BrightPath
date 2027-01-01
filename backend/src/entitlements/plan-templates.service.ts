import { Prisma } from '@prisma/client';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePlanTemplateDto } from './dto/create-plan-template.dto';
import { UpdatePlanTemplateDto } from './dto/update-plan-template.dto';
import { callerCursorArgs } from '../common/keyset-pagination.helper';
import { releaseOnRefusal } from '../common/errors/rolled-back-refusal.helper';

/**
 * Plan Templates data service.
 * plan_templates is a global pricing catalog (no tenant_id) — mutations are
 * gated to PLATFORM_ADMIN at the controller layer.
 */
@Injectable()
export class PlanTemplatesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(status?: string, cursor?: string, limit = 50) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new BadRequestException(
        'limit must be an integer between 1 and 100',
      );
    }
    const where: Prisma.plan_templatesWhereInput = {};
    if (status) where.status = status;
    const [rows, total] = await Promise.all([
      this.prisma.plan_templates.findMany({
        where,
        orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
        take: limit + 1,
        ...callerCursorArgs(cursor),
      }),
      this.prisma.plan_templates.count({ where }),
    ]);
    const hasMore = rows.length > limit;
    const items = hasMore ? rows.slice(0, limit) : rows;
    return {
      items,
      total,
      hasMore,
      nextCursor: hasMore ? (items[items.length - 1]?.id ?? null) : null,
    };
  }

  async create(data: CreatePlanTemplateDto) {
    // Errors are never swallowed: a false 201 with no row would be the result.
    // A database rule's refusal answers 409 with its name.
    return this.write(
      this.prisma.plan_templates.create({
        data: {
          name: data.name,
          version: data.version || 1,
          status: data.status || 'draft',
          features: (data.features || {}) as Prisma.InputJsonValue,
          parameters: (data.parameters || {}) as Prisma.InputJsonValue,
          pricing: (data.pricing || {}) as Prisma.InputJsonValue,
          currency: data.currency,
        },
      }),
    );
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
    if (data.currency !== undefined) patch.currency = data.currency;

    return this.write(
      this.prisma.plan_templates.update({ where: { id }, data: patch }),
    );
  }

  async duplicate(id: string) {
    const source = await this.prisma.plan_templates.findUnique({
      where: { id },
    });
    if (!source) throw new NotFoundException('Plan template not found');

    return this.write(
      this.prisma.plan_templates.create({
        data: {
          name: `${source.name} (Copy)`,
          version: 1,
          status: 'draft',
          features: source.features ?? {},
          parameters: source.parameters ?? {},
          pricing: source.pricing ?? {},
          currency: source.currency,
          metadata: source.metadata ?? {},
        },
      }),
    );
  }

  private write<T>(row: Promise<T>): Promise<T> {
    return releaseOnRefusal(row, 'SAAS.TEMPLATE.CONFLICT');
  }
}
