import { Prisma } from '@prisma/client';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRequisitionDto } from './dto/requisition.dto';
import {
  findRecentDuplicateRequisition,
  toReqDto,
} from './finance-procurement.helpers';

/** INV-CONC-001: serialize the 45-second dedup decision in PostgreSQL. */
export function createRequisitionSerialized(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  dto: CreateRequisitionDto,
) {
  return withNaturalKeyLock(
    prisma,
    'purchase-requisition',
    [tenantId, userId, dto.title, dto.estimated_cost],
    async (tx: Prisma.TransactionClient) => {
      const duplicate = await findRecentDuplicateRequisition(
        tx,
        tenantId,
        userId,
        dto,
      );
      if (duplicate) return toReqDto(duplicate);
      const row = await tx.purchase_requisitions.create({
        data: {
          tenant_id: tenantId,
          title: dto.title,
          category: dto.category,
          description: dto.description ?? null,
          estimated_cost: dto.estimated_cost,
          priority: dto.priority,
          status: 'pending',
          requested_by: userId,
        },
      });
      return toReqDto(row);
    },
  );
}
