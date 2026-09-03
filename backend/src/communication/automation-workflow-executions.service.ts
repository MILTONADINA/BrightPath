import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AutomationWorkflowsService } from './automation-workflows.service';
import type { TenantWideWorkflowAuthority } from './automation-workflow-authority.helper';

export interface WorkflowExecutionResponse {
  id: string;
  workflow_id: string;
  status: string;
  triggered_at: string | null;
  completed_at: string | null;
  result: Record<string, unknown> | null;
  error: string | null;
}

/**
 * Read side for automation-workflow execution history. Split from
 * AutomationWorkflowsService to keep each file under the service line budget.
 * Tenant scoping + workflow-existence guard are delegated to the parent service.
 */
@Injectable()
export class AutomationWorkflowExecutionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly workflows: AutomationWorkflowsService,
  ) {}

  async list(
    authority: TenantWideWorkflowAuthority,
    workflowId: string,
    limit = 50,
  ): Promise<WorkflowExecutionResponse[]> {
    const { tenantId } = authority;
    await this.workflows.requireWorkflow(tenantId, workflowId);
    const rows = await this.prisma.workflow_executions.findMany({
      where: { workflow_id: workflowId, tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: Math.min(Math.max(limit, 1), 100),
    });
    return rows.map((r) => ({
      id: r.id,
      workflow_id: r.workflow_id,
      status: r.status ?? 'pending',
      triggered_at: r.started_at ? r.started_at.toISOString() : null,
      completed_at: r.completed_at ? r.completed_at.toISOString() : null,
      result: (r.trigger_data as Record<string, unknown> | null) ?? null,
      error: r.error_message ?? null,
    }));
  }
}
