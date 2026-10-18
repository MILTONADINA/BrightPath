import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

export async function updateAutomationWorkflow(
  prisma: PrismaService,
  tenantId: string,
  workflowId: string,
  data: Prisma.automation_workflowsUncheckedUpdateManyInput,
) {
  const changed = await prisma.automation_workflows.updateMany({
    where: { id: workflowId, tenant_id: tenantId },
    data,
  });
  if (changed.count !== 1) throw new NotFoundException('Workflow not found');
  const row = await prisma.automation_workflows.findFirst({
    where: { id: workflowId, tenant_id: tenantId },
  });
  if (!row) throw new NotFoundException('Workflow not found');
  return row;
}

export async function toggleAutomationWorkflow(
  prisma: PrismaService,
  tenantId: string,
  workflowId: string,
  enabled: boolean,
): Promise<void> {
  const changed = await prisma.automation_workflows.updateMany({
    where: { id: workflowId, tenant_id: tenantId },
    data: { is_active: enabled, updated_at: new Date() },
  });
  if (changed.count !== 1) throw new NotFoundException('Workflow not found');
}
