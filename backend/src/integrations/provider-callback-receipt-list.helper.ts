/**
 * Feature 55 FR-005 - the paged list the receipt picker reads. Keyset on
 * (received_at, id) descending under tenant and school predicates.
 */
import { BadRequestException } from '@nestjs/common';
import {
  decodeApiReplayCursor,
  encodeApiReplayCursor,
} from '../common/api-replay/api-replay-reconciliation-read.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type {
  ApiProviderObservabilityReceiptListQueryDto,
  ApiProviderObservabilityReceiptPageDto,
} from './dto/provider-callback-list.dto';
import { receiptSchoolWhere } from './provider-callback-reconciliation.helper';

export async function listReceipts(
  prisma: Pick<PrismaService, 'provider_callback_receipts'>,
  tenantId: string,
  scope: ActorOrganizationScope,
  query: ApiProviderObservabilityReceiptListQueryDto,
): Promise<ApiProviderObservabilityReceiptPageDto> {
  const limit = Math.min(Math.max(query.limit ?? 25, 1), 100);
  const after = query.cursor ? decodeApiReplayCursor(query.cursor) : null;
  if (query.cursor && !after) throw new BadRequestException('Invalid cursor');
  const rows = await prisma.provider_callback_receipts.findMany({
    where: {
      tenant_id: tenantId,
      ...receiptSchoolWhere(scope),
      ...(after
        ? {
            OR: [
              { received_at: { lt: after.createdAt } },
              { received_at: after.createdAt, id: { lt: after.id } },
            ],
          }
        : {}),
    },
    orderBy: [{ received_at: 'desc' }, { id: 'desc' }],
    take: limit + 1,
    select: {
      id: true,
      provider_operation: true,
      environment: true,
      state: true,
      received_at: true,
    },
  });
  const page = rows.slice(0, limit);
  const last = page[page.length - 1];
  return {
    items: page.map((row) => ({
      ...row,
      received_at: row.received_at.toISOString(),
    })),
    next_cursor:
      rows.length > limit && last
        ? encodeApiReplayCursor({ createdAt: last.received_at, id: last.id })
        : null,
    pagination: 'LIVE_KEYSET',
  };
}
