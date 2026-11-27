import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors';
import {
  appendAuditFact,
  runAuditedTransaction,
} from './audit-fact-writer.helper';
import {
  AUDIT_EVENTS_SELECT,
  buildAuditEventsWhere,
  encodeSequenceCursor,
  resolveAuditEventsScope,
  toAuditFactDto,
  type AuditEventsCaller,
  type AuditEventsRow,
  type AuditEventsScope,
} from './audit-events-scope.helper';
import type { AuditFactInput } from './audit-fact.types';
import type { DurableProcessAuditEventsQueryDto } from './dto/durable-process-audit-query.dto';
import type { DurableProcessAuditEventsPageDto } from './dto/durable-process-audit-response.dto';

export const AUDIT_EVENTS_SEARCH_OPERATION = 'audit.events.search';

/**
 * GET /audit/events (FR-002): keyset search over audit_facts. Reading audit is
 * itself audited by a separate authority: an ACCESS_AUDIT fact is committed in
 * the same transaction as the read, so results are never released when the
 * access fact cannot be recorded.
 */
@Injectable()
export class AuditEventsService {
  private readonly logger = new Logger(AuditEventsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async search(
    caller: AuditEventsCaller,
    query: DurableProcessAuditEventsQueryDto,
  ): Promise<DurableProcessAuditEventsPageDto> {
    let scope: AuditEventsScope;
    try {
      scope = resolveAuditEventsScope(caller, query);
    } catch (err) {
      await this.recordDenied(caller, query, err);
      throw err;
    }
    const limit = Math.min(query.limit ?? 25, 100);
    const where = buildAuditEventsWhere(scope, query);
    return runAuditedTransaction(this.prisma, async (tx) => {
      const rows = (await tx.audit_facts.findMany({
        where,
        select: AUDIT_EVENTS_SELECT,
        orderBy: { sequence: 'desc' },
        take: limit + 1,
      })) as AuditEventsRow[];
      const page = rows.slice(0, limit);
      const hasMore = rows.length > limit;
      const result: DurableProcessAuditEventsPageDto = {
        data: page.map(toAuditFactDto),
        meta: {
          limit,
          has_more: hasMore,
          next_cursor: hasMore
            ? encodeSequenceCursor(page[page.length - 1].sequence)
            : null,
        },
      };
      return {
        result,
        facts: [this.accessFact(caller, scope, 'ALLOWED', 'granted')],
      };
    });
  }

  private accessFact(
    caller: AuditEventsCaller,
    scope: Pick<AuditEventsScope, 'tenantId' | 'organizationId'>,
    decision: 'ALLOWED' | 'DENIED',
    reasonCategory: string,
  ): AuditFactInput {
    return {
      tenantId: scope.tenantId,
      organizationId: scope.organizationId,
      factClass: 'ACCESS_AUDIT',
      catalogueOperationId: AUDIT_EVENTS_SEARCH_OPERATION,
      principalType: caller.operator ? 'OPERATOR' : 'USER',
      principalId: caller.principalId,
      decision,
      reasonCategory,
      targetRef: scope.organizationId
        ? `organization:${scope.organizationId}`
        : `tenant:${scope.tenantId}`,
    };
  }

  /**
   * A denied search is audited too (BP-BLUEPRINT-0140) when the tenant it
   * targeted is known. The denial stands even if this record cannot be
   * written: refusing is the safe outcome, and no data was released.
   */
  private async recordDenied(
    caller: AuditEventsCaller,
    query: DurableProcessAuditEventsQueryDto,
    err: unknown,
  ): Promise<void> {
    const tenantId = caller.operator ? query.tenant_id : caller.tenantId;
    if (!tenantId || !(err instanceof DomainException)) return;
    // Attribute the denial to a school only when it is one the caller holds.
    const held = caller.organizationIds;
    let organizationId: string | null = null;
    if (!caller.operator && query.organization_id) {
      organizationId = held.includes(query.organization_id)
        ? query.organization_id
        : null;
    } else if (!caller.operator && held.length === 1) {
      organizationId = held[0];
    }
    const fact = this.accessFact(
      caller,
      { tenantId, organizationId },
      'DENIED',
      'capability_or_scope_denied',
    );
    // FR-017: awaited, and a failed denial record is reported (category only),
    // never silently dropped; the refusal itself still stands.
    try {
      await this.prisma.$transaction((tx) => appendAuditFact(tx, fact));
    } catch {
      this.logger.error('audit_denial_fact_write_failed');
    }
  }
}
