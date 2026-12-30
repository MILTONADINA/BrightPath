import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma, type ledger_adjustments } from '@prisma/client';
import {
  decodeListCursorId,
  encodeListCursor,
} from '../../common/bound-list-cursor.helper';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import type {
  FinanceLedgerAdjustmentListQueryDto,
  FinanceLedgerAdjustmentPageDto,
  FinanceLedgerAdjustmentResponseDto,
} from './dto/ledger-credit.dto';
import { ledgerPageLimit } from './ledger.constants';
import { ledgerOrganizationWhere } from './ledger-headroom.helper';

type Tx = Prisma.TransactionClient;
type AdjustmentRow = ledger_adjustments;

export function toAdjustmentResponse(row: {
  id: string;
  kind: string;
  origin: string;
  obligation_id: string | null;
  settlement_id: string | null;
  amount: Prisma.Decimal.Value;
  currency: string;
  status: string;
  correction_of: string | null;
  version: number;
}): FinanceLedgerAdjustmentResponseDto {
  return {
    id: row.id,
    kind: row.kind as FinanceLedgerAdjustmentResponseDto['kind'],
    origin: row.origin,
    obligation_id: row.obligation_id,
    settlement_id: row.settlement_id,
    amount: new Prisma.Decimal(row.amount).toFixed(2),
    currency: row.currency,
    status: row.status,
    correction_of: row.correction_of,
    version: row.version,
    is_payment: false,
  };
}

/** Replay lookup for a request intent, inside the caller's schools. */
export function findAdjustmentByIntent(
  tx: Tx,
  tenantId: string,
  scope: ActorOrganizationScope,
  intentId: string,
) {
  return tx.ledger_adjustments.findFirst({
    where: {
      tenant_id: tenantId,
      intent_id: intentId,
      ...ledgerOrganizationWhere(scope),
    },
  });
}

/** Load one adjustment of one kind inside the caller's schools. */
export async function loadAdjustment(
  tx: Tx,
  tenantId: string,
  scope: ActorOrganizationScope,
  id: string,
  kind: 'credit' | 'refund' | 'reversal',
): Promise<AdjustmentRow> {
  const row = await tx.ledger_adjustments.findFirst({
    where: { id, tenant_id: tenantId, kind, ...ledgerOrganizationWhere(scope) },
  });
  if (!row) throw new NotFoundException('Adjustment not found');
  return row;
}

/**
 * The single decision transition, as a compare-and-set on status + version.
 * The fact's money, target and requester never change (DB trigger backstop).
 */
export async function claimAdjustmentDecision(
  tx: Tx,
  row: AdjustmentRow,
  args: {
    status: 'applied' | 'rejected';
    approverId: string;
    decisionIntentId: string;
    decisionDigest: string;
  },
): Promise<AdjustmentRow> {
  const now = new Date();
  const claimed = await tx.ledger_adjustments.updateMany({
    where: {
      id: row.id,
      tenant_id: row.tenant_id,
      organization_id: row.organization_id,
      status: 'requested',
      version: row.version,
    },
    data: {
      status: args.status,
      approved_by: args.approverId,
      decided_at: now,
      decision_intent_id: args.decisionIntentId,
      decision_digest: args.decisionDigest,
      version: { increment: 1 },
      updated_at: now,
    },
  });
  if (claimed.count !== 1) {
    throw new ConflictException('This adjustment changed; reload and retry');
  }
  return {
    ...row,
    status: args.status,
    approved_by: args.approverId,
    decided_at: now,
    decision_intent_id: args.decisionIntentId,
    decision_digest: args.decisionDigest,
    version: row.version + 1,
    updated_at: now,
  };
}

/** Bounded cursor page (≤100) of one adjustment kind with completeness. */
export async function listAdjustments(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  kind: 'credit' | 'reversal',
  query: FinanceLedgerAdjustmentListQueryDto,
): Promise<FinanceLedgerAdjustmentPageDto> {
  const limit = ledgerPageLimit(query.limit);
  const binding = {
    endpoint:
      kind === 'credit' ? 'GET /finance/credits' : 'GET /finance/reversals',
    keyKind: 'id' as const,
    filter: { kind, status: query.status },
    tenantId,
    schoolIds: scope.tenantWide ? null : scope.organizationIds,
  };
  const after = decodeListCursorId(query.cursor, binding);
  const rows = await prisma.ledger_adjustments.findMany({
    where: {
      tenant_id: tenantId,
      kind,
      ...ledgerOrganizationWhere(scope),
      ...(query.status ? { status: query.status } : {}),
      ...(after !== undefined ? { id: { gt: after } } : {}),
    },
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const page = rows.slice(0, limit);
  const hasMore = rows.length > limit;
  return {
    data: page.map(toAdjustmentResponse),
    pagination: 'LIVE_KEYSET' as const,
    next_cursor: hasMore
      ? encodeListCursor(page[page.length - 1].id, binding)
      : null,
    complete: !hasMore,
  };
}
