import { LIVE_KEYSET } from '../../common/dto/keyset-list-mode.dto';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import {
  decodeListCursorId,
  encodeListCursor,
} from '../../common/bound-list-cursor.helper';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  exactMoney,
  semanticDigest,
} from '../finance-collection-intent.helper';
import type {
  FinanceLedgerAllocateDto,
  FinanceLedgerAllocationListQueryDto,
  FinanceLedgerAllocationPageDto,
  FinanceLedgerAllocationResponseDto,
  FinanceLedgerSettlementSummaryDto,
} from './dto/ledger-allocation.dto';
import {
  LEDGER_APPROVED_ALLOCATION_POLICY,
  LEDGER_CONCLUSIVE_SETTLEMENT_STATES,
  ledgerPageLimit,
} from './ledger.constants';
import {
  loadLedgerSettlement,
  type LedgerSettlementView,
} from './ledger-headroom.helper';

export interface LedgerAllocationLine {
  obligationId: string;
  amount: Prisma.Decimal;
}

/**
 * Validate the explicit lines: exact positive money, each obligation named at
 * most once, deterministic order. No line is ever inferred (FR-022).
 */
export function parseAllocationLines(
  dto: FinanceLedgerAllocateDto,
): LedgerAllocationLine[] {
  const seen = new Set<string>();
  const lines = dto.lines.map((line) => {
    if (seen.has(line.obligation_id)) {
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_INVALID,
        'Each obligation may appear only once in one allocation',
      );
    }
    seen.add(line.obligation_id);
    return {
      obligationId: line.obligation_id,
      amount: exactMoney(line.amount),
    };
  });
  return lines.sort((a, b) => a.obligationId.localeCompare(b.obligationId));
}

export function allocationDigest(
  settlementId: string,
  dto: FinanceLedgerAllocateDto,
  lines: LedgerAllocationLine[],
): string {
  return semanticDigest('finance.settlement.allocate', {
    settlement_id: settlementId,
    currency: dto.currency,
    lines: JSON.stringify(
      lines.map((l) => [l.obligationId, l.amount.toFixed(2)]),
    ),
  });
}

export function sumLines(lines: LedgerAllocationLine[]): Prisma.Decimal {
  return lines.reduce((acc, l) => acc.plus(l.amount), new Prisma.Decimal(0));
}

export function toAllocationResponse(row: {
  id: string;
  settlement_id: string;
  obligation_id: string;
  kind: string;
  amount: Prisma.Decimal.Value;
  currency: string;
  intent_id: string;
  cause_adjustment_id: string | null;
  created_at: Date;
}): FinanceLedgerAllocationResponseDto {
  return {
    id: row.id,
    settlement_id: row.settlement_id,
    obligation_id: row.obligation_id,
    kind: row.kind as 'allocate' | 'unwind',
    amount: new Prisma.Decimal(row.amount).toFixed(2),
    currency: row.currency,
    intent_id: row.intent_id,
    cause_adjustment_id: row.cause_adjustment_id,
    created_at: row.created_at.toISOString(),
  };
}

export function toSettlementSummary(
  s: LedgerSettlementView,
): FinanceLedgerSettlementSummaryDto {
  return {
    settlement_id: s.id,
    state: s.state,
    is_settled: LEDGER_CONCLUSIVE_SETTLEMENT_STATES.includes(s.state),
    currency: s.currency,
    amount: s.amount.toFixed(2),
    allocated: s.netAllocated.toFixed(2),
    returned: s.returned.toFixed(2),
    reserved: s.reserved.toFixed(2),
    unallocated: s.unallocated.toFixed(2),
    allocation_policy: LEDGER_APPROVED_ALLOCATION_POLICY,
  };
}

/** Bounded cursor page (≤100) with the settlement's visible remainder. */
export async function listSettlementAllocations(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  settlementId: string,
  query: FinanceLedgerAllocationListQueryDto,
): Promise<FinanceLedgerAllocationPageDto> {
  const limit = ledgerPageLimit(query.limit);
  const binding = {
    endpoint: 'GET /finance/settlements/:id/allocations',
    keyKind: 'id' as const,
    filter: { settlement_id: settlementId },
    tenantId,
    schoolIds: scope.tenantWide ? null : scope.organizationIds,
  };
  const after = decodeListCursorId(query.cursor, binding);
  return prisma.$transaction(async (tx) => {
    const settlement = await loadLedgerSettlement(tx, {
      tenantId,
      settlementId,
      scope,
    });
    const rows = await tx.ledger_allocations.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: settlement.organizationId,
        settlement_id: settlement.id,
        ...(after !== undefined ? { id: { gt: after } } : {}),
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    const hasMore = rows.length > limit;
    return {
      data: page.map(toAllocationResponse),
      next_cursor: hasMore
        ? encodeListCursor(page[page.length - 1].id, binding)
        : null,
      complete: !hasMore,
      pagination: LIVE_KEYSET,
      settlement: toSettlementSummary(settlement),
    };
  });
}
