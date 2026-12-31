import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { PLAN_INSTANCE_SELECT } from './plan-instance.select';
import type {
  CreatePlanInstanceDto,
  PlanInstanceDto,
} from './dto/plan-catalogue.dto';

/**
 * Feature 93 PLC-4: an instance is only ever `draft` or `cancelled` here. It
 * confers no entitlement and the invoice generators refuse both.
 */
@Injectable()
export class PlanInstanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async create(
    tenantId: string,
    dto: CreatePlanInstanceDto,
    by: string,
  ): Promise<PlanInstanceDto> {
    const tenant = await this.prisma.tenants.findFirst({
      where: { id: tenantId },
      select: { id: true },
    });
    if (!tenant) throw new NotFoundException('Tenant not found');
    const definition = await this.prisma.plan_definitions.findFirst({
      where: { id: dto.plan_definition_id, status: 'active' },
      select: { id: true },
    });
    if (!definition) throw new NotFoundException('Plan definition not found');
    try {
      const row = await this.prisma.plan_instances.create({
        data: {
          id: dto.id,
          tenant_id: tenantId,
          plan_definition_id: dto.plan_definition_id,
          billing_cycle: dto.billing_cycle,
          status: 'draft',
          started_at: null,
          expires_at: null,
          next_billing_date: null,
        },
        select: PLAN_INSTANCE_SELECT,
      });
      this.record(tenantId, row.id, by, 'draft');
      return row;
    } catch (error) {
      if (
        !(error instanceof Prisma.PrismaClientKnownRequestError) ||
        error.code !== 'P2002'
      )
        throw error;
      const stored = await this.find(tenantId, dto.id);
      if (
        !stored ||
        stored.plan_definition_id !== dto.plan_definition_id ||
        stored.billing_cycle !== dto.billing_cycle
      )
        throw new ConflictException('PLAN_INSTANCE_CONFLICT');
      return stored;
    }
  }

  async cancel(
    tenantId: string,
    id: string,
    by: string,
  ): Promise<PlanInstanceDto> {
    const changed = await this.prisma.plan_instances.updateMany({
      where: { id, tenant_id: tenantId, status: 'draft' },
      data: { status: 'cancelled', updated_at: new Date() },
    });
    const stored = await this.find(tenantId, id);
    if (!stored) throw new NotFoundException('Plan instance not found');
    if (stored.status !== 'cancelled')
      throw new ConflictException('PLAN_INSTANCE_NOT_DRAFT');
    if (changed.count) this.record(tenantId, id, by, 'cancelled');
    return stored;
  }

  private find(tenantId: string, id: string): Promise<PlanInstanceDto | null> {
    return this.prisma.plan_instances.findFirst({
      where: { id, tenant_id: tenantId },
      select: PLAN_INSTANCE_SELECT,
    });
  }

  private record(tenantId: string, id: string, by: string, status: string) {
    this.audit.log({
      tenantId,
      userId: by,
      action: status === 'draft' ? 'CREATE' : 'UPDATE',
      resourceType: 'PlanInstance',
      resourceId: id,
      changes: { status },
    });
  }
}
