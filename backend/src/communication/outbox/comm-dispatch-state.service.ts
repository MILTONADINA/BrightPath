import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  COMM_CAPABILITY_GRANTS,
  requireCommCapability,
  type CommCapabilityGrantSource,
} from './comm-capability-grants';
import {
  readDispatchStateRows,
  toDispatchRecipientState,
} from './comm-dispatch-state.helper';
import type {
  CommDispatchStateQueryDto,
  CommDispatchStateResponseDto,
} from '../dto/comm-outbox.dto';

export const COMM_DISPATCH_NOT_FOUND = 'COMM_DISPATCH_NOT_FOUND';

/**
 * features/feature-09 FR-013 / US-09.4: GET /communication/dispatches/{id}. Authority
 * is the communication.outbox.read capability for the named school; no grant source
 * is decided (OWNER-GRANT-001), so it refuses by default. Every query carries the
 * tenant and school predicates (the backend bypasses RLS). An unknown dispatch, or one
 * of another school or tenant, reads as not found (existence hiding).
 */
@Injectable()
export class CommDispatchStateService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COMM_CAPABILITY_GRANTS)
    private readonly grants: CommCapabilityGrantSource,
  ) {}

  async read(
    tenantId: string,
    actorId: string,
    dispatchRef: string,
    query: CommDispatchStateQueryDto,
  ): Promise<CommDispatchStateResponseDto> {
    await requireCommCapability(this.grants, {
      tenantId,
      organizationId: query.organization_id,
      actorId,
      capability: 'communication.outbox.read',
    });
    const limit = Math.min(query.limit ?? 50, 100);
    const offset = query.offset ?? 0;
    const rows = await readDispatchStateRows(
      this.prisma,
      tenantId,
      query.organization_id,
      dispatchRef,
      limit,
      offset,
    );
    if (rows.length === 0 && offset === 0) {
      throw new NotFoundException(COMM_DISPATCH_NOT_FOUND);
    }
    const page = rows.slice(0, limit);
    const operationIds = page.flatMap((row) =>
      row.recipient_operation_id ? [row.recipient_operation_id] : [],
    );
    const operations =
      operationIds.length === 0
        ? []
        : await this.prisma.comm_recipient_operations.findMany({
            where: {
              tenant_id: tenantId,
              organization_id: query.organization_id,
              id: { in: operationIds },
              message: {
                tenant_id: tenantId,
                organization_id: query.organization_id,
                intent_id: dispatchRef,
              },
            },
            select: { id: true, cost_minor: true, currency: true },
            take: limit,
          });
    const costs = new Map(
      operations.map((operation) => [operation.id, operation]),
    );
    return {
      dispatch_ref: dispatchRef,
      items: page.map((row) =>
        toDispatchRecipientState(
          row,
          row.recipient_operation_id
            ? (costs.get(row.recipient_operation_id) ?? null)
            : null,
        ),
      ),
      limit,
      offset,
      has_more: rows.length > limit,
    };
  }
}
