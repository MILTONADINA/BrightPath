import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertStoreRequisitionTransition } from './assets-requisition-transition.helper';
import {
  resolveStoreActorContext,
  storeWriteScopeSql,
} from './assets-stores-scope.helper';

/** State-machine + same-school CAS for one store requisition transition. */
export async function processScopedStoreRequisition(
  prisma: PrismaService,
  userId: string,
  requisitionId: string,
  status: string,
) {
  const { tenantId, scope } = await resolveStoreActorContext(prisma, userId);
  const [current] = await prisma.$queryRaw<
    Array<{ status: string; requester_id: string | null }>
  >(Prisma.sql`
    SELECT status, requester_id FROM public.store_requisitions
    WHERE id = ${requisitionId}::uuid AND tenant_id = ${tenantId}::uuid ${storeWriteScopeSql(scope)}
    LIMIT 1
  `);
  if (!current) throw new NotFoundException('Requisition not found');
  const from = current.status ?? 'pending';
  assertStoreRequisitionTransition(from, status, current.requester_id, userId);
  const [row] = await prisma.$queryRaw<Array<Record<string, unknown>>>(
    Prisma.sql`
      UPDATE public.store_requisitions
      SET status = ${status}, processed_at = now(), updated_at = now()
      WHERE id = ${requisitionId}::uuid AND tenant_id = ${tenantId}::uuid ${storeWriteScopeSql(scope)}
        AND status = ${from}
      RETURNING *
    `,
  );
  if (!row) throw new ConflictException('Requisition changed concurrently');
  return row;
}
