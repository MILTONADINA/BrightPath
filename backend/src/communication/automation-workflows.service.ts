import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateAutomationWorkflowDto,
  UpdateAutomationWorkflowDto,
} from './dto/automation-workflow.dto';
import {
  toggleAutomationWorkflow,
  updateAutomationWorkflow,
} from './automation-workflow-write.helper';
import type { TenantWideWorkflowAuthority } from './automation-workflow-authority.helper';

export interface AutomationWorkflowResponse {
  id: string;
  tenant_id: string;
  name: string;
  description: string | null;
  trigger_type: string;
  trigger_config: Record<string, unknown>;
  actions: Array<{ type: string; config: Record<string, unknown> }>;
  is_enabled: boolean;
  execution_count: number;
  last_executed_at: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Automation-workflow engine backing the portal integrations-and-workflows page.
 * Tenant is the already-authenticated JWT snapshot carried with the controller's
 * tenant-wide authority proof, never a request-body value or a later mutable
 * profile lookup. The model has no deleted_at column, so delete is a hard delete
 * (executions are removed in the same transaction).
 */
@Injectable()
export class AutomationWorkflowsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    authority: TenantWideWorkflowAuthority,
  ): Promise<AutomationWorkflowResponse[]> {
    const { tenantId } = authority;
    const rows = await this.prisma.automation_workflows.findMany({
      where: { tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: 200,
    });
    return rows.map((r) => this.toResponse(r));
  }

  async create(
    authority: TenantWideWorkflowAuthority,
    dto: CreateAutomationWorkflowDto,
  ): Promise<AutomationWorkflowResponse> {
    const { tenantId, userId } = authority;
    const row = await this.prisma.automation_workflows.create({
      data: {
        tenant_id: tenantId,
        name: dto.name,
        description: dto.description ?? null,
        trigger_type: dto.trigger_type,
        trigger_config: (dto.trigger_config ?? {}) as Prisma.InputJsonValue,
        actions: (dto.actions ?? []) as unknown as Prisma.InputJsonValue,
        is_active: dto.is_enabled ?? false,
        created_by: userId,
      },
    });
    return this.toResponse(row);
  }

  async update(
    authority: TenantWideWorkflowAuthority,
    workflowId: string,
    dto: UpdateAutomationWorkflowDto,
  ): Promise<AutomationWorkflowResponse> {
    const { tenantId } = authority;
    const row = await updateAutomationWorkflow(
      this.prisma,
      tenantId,
      workflowId,
      {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.trigger_type !== undefined
          ? { trigger_type: dto.trigger_type }
          : {}),
        ...(dto.trigger_config !== undefined
          ? {
              trigger_config: dto.trigger_config as Prisma.InputJsonValue,
            }
          : {}),
        ...(dto.actions !== undefined
          ? { actions: dto.actions as unknown as Prisma.InputJsonValue }
          : {}),
        ...(dto.is_enabled !== undefined ? { is_active: dto.is_enabled } : {}),
        updated_at: new Date(),
      },
    );
    return this.toResponse(row);
  }

  async toggle(
    authority: TenantWideWorkflowAuthority,
    workflowId: string,
    enabled: boolean,
  ): Promise<void> {
    const { tenantId } = authority;
    await toggleAutomationWorkflow(this.prisma, tenantId, workflowId, enabled);
  }

  async remove(
    authority: TenantWideWorkflowAuthority,
    workflowId: string,
  ): Promise<void> {
    const { tenantId } = authority;
    await this.requireWorkflow(tenantId, workflowId);
    const now = new Date();
    // No deleted_at column on automation_workflows -> hard delete. Stop any
    // still-pending executions first, then drop the workflow, atomically.
    await this.prisma.$transaction([
      this.prisma.workflow_executions.updateMany({
        where: {
          workflow_id: workflowId,
          tenant_id: tenantId,
          status: { in: ['pending', 'running'] },
        },
        data: { status: 'cancelled', completed_at: now, updated_at: now },
      }),
      this.prisma.automation_workflows.deleteMany({
        where: { id: workflowId, tenant_id: tenantId },
      }),
    ]);
  }

  async requireWorkflow(tenantId: string, workflowId: string): Promise<void> {
    const existing = await this.prisma.automation_workflows.findFirst({
      where: { id: workflowId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('Workflow not found');
  }

  private toResponse(row: Record<string, unknown>): AutomationWorkflowResponse {
    const actions = row['actions'];
    return {
      id: row['id'] as string,
      tenant_id: row['tenant_id'] as string,
      name: row['name'] as string,
      description: (row['description'] as string) ?? null,
      trigger_type: row['trigger_type'] as string,
      trigger_config: (row['trigger_config'] as Record<string, unknown>) ?? {},
      actions: Array.isArray(actions)
        ? (actions as Array<{ type: string; config: Record<string, unknown> }>)
        : [],
      is_enabled: (row['is_active'] as boolean) ?? false,
      execution_count: (row['run_count'] as number) ?? 0,
      last_executed_at:
        row['last_run_at'] instanceof Date
          ? row['last_run_at'].toISOString()
          : ((row['last_run_at'] as string) ?? null),
      created_at: this.toIso(row['created_at']),
      updated_at: this.toIso(row['updated_at']),
    };
  }

  private toIso(value: unknown): string {
    return value instanceof Date
      ? value.toISOString()
      : ((value as string) ?? new Date(0).toISOString());
  }
}
