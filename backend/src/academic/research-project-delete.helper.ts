import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Hard-delete one research register entry and write its audit row
 * (INV-TRUTH-035). The audit write is not swallowed: a failure surfaces to the
 * caller (INV-SEC-010), so a delete never reports success without its record.
 */
export async function deleteResearchProject(
  prisma: PrismaService,
  args: {
    id: string;
    tenantId: string;
    userId: string;
    scopeWhere: Prisma.research_projectsWhereInput;
  },
): Promise<void> {
  const result = await prisma.research_projects.deleteMany({
    where: { id: args.id, tenant_id: args.tenantId, ...args.scopeWhere },
  });
  if (result.count === 0) {
    throw new NotFoundException('Research project not found');
  }
  await prisma.audit_logs.create({
    data: {
      tenant_id: args.tenantId,
      user_id: args.userId,
      action: 'research_project.delete',
      resource_type: 'research_project',
      resource_id: args.id,
      status: 'success',
    },
  });
}
