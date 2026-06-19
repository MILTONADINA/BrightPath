import { PrismaService } from '../prisma/prisma.service';
import { CreateRequisitionDto } from './dto/requisition.dto';

/**
 * Idempotency backstop for createRequisition: purchase_requisitions has no
 * @@unique (legitimately-distinct requisitions can share title/cost), so a
 * double-submit would create a duplicate pending requisition. Returns a
 * matching pending row from the same requester within the last ~45s, or null.
 * This is a time-windowed server-side guard only — no hard DB constraint.
 */
export function findRecentDuplicateRequisition(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  dto: CreateRequisitionDto,
) {
  return prisma.purchase_requisitions.findFirst({
    where: {
      tenant_id: tenantId,
      requested_by: userId,
      title: dto.title,
      estimated_cost: dto.estimated_cost,
      status: 'pending',
      created_at: { gte: new Date(Date.now() - 45_000) },
    },
  });
}
