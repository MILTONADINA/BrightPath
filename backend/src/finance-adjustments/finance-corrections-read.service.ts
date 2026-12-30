import { Injectable } from '@nestjs/common';
import {
  Prisma,
  type ledger_correction_decisions,
  type ledger_corrections,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import {
  FinanceAdjustmentsCorrectionDetailDto,
  FinanceAdjustmentsCorrectionListQueryDto,
  FinanceAdjustmentsCorrectionListResponseDto,
  FinanceAdjustmentsCorrectionSummaryDto,
  type CorrectionState,
} from './dto/finance-adjustments-correction.dto';
import { ledgerMoney } from './finance-adjustments-money.helper';
import {
  boundedLimit,
  leafWhere,
  notInScope,
} from './finance-adjustments-scope.helper';
import {
  balancedEntries,
  settlementHeadroom,
} from './finance-corrections-headroom.helper';

type CorrectionRow = ledger_corrections & {
  decision: ledger_correction_decisions | null;
};

/** State is derived from the appended decision fact; nothing stores it. */
export function correctionState(row: CorrectionRow): CorrectionState {
  if (!row.decision) return 'pending_approval';
  return row.decision.decision === 'approved' ? 'approved' : 'refused';
}

/** Prisma predicate for one derived state (one-to-one decision relation). */
export function stateWhere(
  status?: CorrectionState,
): Prisma.ledger_correctionsWhereInput {
  if (status === 'pending_approval') return { decision: { is: null } };
  if (status === 'approved')
    return { decision: { is: { decision: 'approved' } } };
  if (status === 'refused')
    return { decision: { is: { decision: 'refused' } } };
  return {};
}

/**
 * BP-FIN-CORRECTION-001 read side (FR-019, Screen "Corrections"). An
 * approver opens a correction someone else prepared; a preparer sees the
 * state of their own. Every query carries the tenant AND leaf-school
 * predicates of the server principal (Prisma bypasses RLS); an id outside
 * that scope answers the same uniform 404 as an id that does not exist.
 * Nothing here writes: decisions go through FinanceCorrectionsService.decide.
 */
@Injectable()
export class FinanceCorrectionsReadService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    p: FinanceAdjustmentsPrincipal,
    q: FinanceAdjustmentsCorrectionListQueryDto,
  ): Promise<FinanceAdjustmentsCorrectionListResponseDto> {
    const limit = boundedLimit(q.limit);
    const page = await this.prisma.ledger_corrections.findMany({
      where: {
        ...leafWhere(p),
        ...stateWhere(q.status),
        ...(q.after ? { id: { gt: q.after } } : {}),
      },
      include: { decision: true },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const rows = page.slice(0, limit);
    return {
      items: rows.map((row) => this.toSummary(p, row)),
      pagination: 'LIVE_KEYSET',
      next_cursor: page.length > limit ? rows[rows.length - 1].id : null,
      completeness: page.length > limit ? 'INCOMPLETE' : 'COMPLETE',
    };
  }

  async get(
    p: FinanceAdjustmentsPrincipal,
    id: string,
  ): Promise<FinanceAdjustmentsCorrectionDetailDto> {
    return this.prisma.$transaction(
      async (tx) => {
        const row = await tx.ledger_corrections.findFirst({
          where: { id, ...leafWhere(p) },
          include: { decision: true },
        });
        if (!row) throw notInScope();
        const source = await tx.ledger_settlements.findFirst({
          where: { id: row.source_id, ...leafWhere(p) },
          select: { id: true, amount_minor: true, currency: true },
        });
        if (!source) throw notInScope();
        const head = await settlementHeadroom(tx, p, source);
        return this.toDetail(p, row, head, source.currency);
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }

  private toSummary(
    p: FinanceAdjustmentsPrincipal,
    row: CorrectionRow,
  ): FinanceAdjustmentsCorrectionSummaryDto {
    return {
      id: row.id,
      source_id: row.source_id,
      kind: row.kind,
      money: ledgerMoney(row.amount_minor, row.currency),
      state: correctionState(row),
      prepared_by: row.prepared_by,
      caller_is_preparer: row.prepared_by === p.actorId,
      created_at: row.created_at.toISOString(),
    };
  }

  private toDetail(
    p: FinanceAdjustmentsPrincipal,
    row: CorrectionRow,
    head: { remaining: bigint; version: number },
    sourceCurrency: string,
  ): FinanceAdjustmentsCorrectionDetailDto {
    const state = correctionState(row);
    return {
      id: row.id,
      source_id: row.source_id,
      prior_correction_id: row.prior_correction_id,
      kind: row.kind,
      money: ledgerMoney(row.amount_minor, row.currency),
      base_version: row.base_version,
      state,
      // Entries exist only once approved, matching the write-side response.
      entries:
        state === 'approved' ? balancedEntries(row.kind, row.amount_minor) : [],
      prepared_by: row.prepared_by,
      decided_by: row.decision?.decided_by ?? null,
      replayed: false,
      reason: row.reason,
      evidence_ref: row.evidence_ref,
      destination_ref: row.destination_ref,
      created_at: row.created_at.toISOString(),
      decided_at: row.decision ? row.decision.created_at.toISOString() : null,
      decision_note: row.decision?.note ?? null,
      // Remaining value is in the source currency; never combined with another.
      source_remaining: ledgerMoney(head.remaining, sourceCurrency),
      source_version: head.version,
      caller_is_preparer: row.prepared_by === p.actorId,
    };
  }
}
