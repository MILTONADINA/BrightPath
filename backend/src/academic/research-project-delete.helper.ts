import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Feature 77 FR-013/FR-016: research results and examiner review receipts are
 * immutable, retained records ("deletion requests respect statutory retention
 * of results"). Their foreign keys to research_projects (and receipts' to
 * examiner_appointments) are ON DELETE RESTRICT, so PostgreSQL refuses to
 * delete a project that has any; that refusal (P2003) is a 409, not a 500.
 */
function refuseRetainedRecords(error: unknown): never {
  if ((error as { code?: string })?.code === 'P2003') {
    throw new ConflictException(
      'Cannot delete research project: it has recorded research results or ' +
        'examiner review receipts, which are retained.',
    );
  }
  throw error;
}

/**
 * Hard-delete one research register entry and write its audit row
 * (INV-TRUTH-035). The audit write is not swallowed: a failure surfaces to the
 * caller (INV-SEC-010), so a delete never reports success without its record. Both writes share one
 * transaction, so a failed audit insert rolls the delete back.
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
  await prisma.$transaction(async (tx) => {
    const result = await tx.research_projects
      .deleteMany({
        where: { id: args.id, tenant_id: args.tenantId, ...args.scopeWhere },
      })
      .catch(refuseRetainedRecords);
    if (result.count === 0) {
      throw new NotFoundException('Research project not found');
    }
    // Same transaction: a failed audit insert rolls the delete back.
    await tx.audit_logs.create({
      data: {
        tenant_id: args.tenantId,
        user_id: args.userId,
        action: 'research_project.delete',
        resource_type: 'research_project',
        resource_id: args.id,
        status: 'success',
      },
    });
  });
}
