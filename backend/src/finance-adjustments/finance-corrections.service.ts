import { Injectable } from '@nestjs/common';
import type { ledger_correction_decisions, ledger_corrections } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import {
  FinanceAdjustmentsCorrectionResponseDto,
  FinanceAdjustmentsDecideCorrectionDto,
  FinanceAdjustmentsPrepareCorrectionDto,
} from './dto/finance-adjustments-correction.dto';
import { assertSameCurrency, ledgerMoney, toMinorUnits } from './finance-adjustments-money.helper';
import { commitOnce, semanticDigest, writeFinanceAdjustmentsAudit } from './finance-adjustments-intent.helper';
import { leafWhere, notInScope } from './finance-adjustments-scope.helper';
import { balancedEntries, lockSettlement, settlementHeadroom } from './finance-corrections-headroom.helper';
import { assertWithinApprovalPolicy } from './finance-approval-policy-gate.helper';

type CorrectionRow = ledger_corrections & { decision: ledger_correction_decisions | null };

function stale(): DomainException {
  return new DomainException(ErrorCode.FINANCE_STALE_BASE, 'Source changed since this correction was prepared');
}

/**
 * BP-FIN-CORRECTION-001 / US-18.2. A correction is an appended fact linked to
 * its source; approval is a second appended fact by a different actor. No
 * settlement, invoice or prior correction row is updated or deleted here.
 */
@Injectable()
export class FinanceCorrectionsService {
  constructor(private readonly prisma: PrismaService) {}

  async prepare(
    p: FinanceAdjustmentsPrincipal,
    dto: FinanceAdjustmentsPrepareCorrectionDto,
  ): Promise<FinanceAdjustmentsCorrectionResponseDto> {
    const amountMinor = toMinorUnits(dto.amount, dto.currency);
    if (amountMinor <= 0n) {
      throw new DomainException(ErrorCode.FINANCE_AMOUNT_NOT_REPRESENTABLE, 'Amount must be greater than zero');
    }
    const digest = semanticDigest(p, dto);
    const find = () =>
      this.prisma.ledger_corrections.findFirst({
        where: { ...leafWhere(p), intent_id: dto.intent_id },
        include: { decision: true },
      });
    const { fact, replayed } = await commitOnce<CorrectionRow>(digest, find, () =>
      this.prisma.$transaction(async (tx) => {
        const source = await lockSettlement(tx, p, dto.source_id);
        assertSameCurrency(source.currency, dto.currency);
        if (dto.prior_correction_id) {
          const prior = await tx.ledger_corrections.findFirst({
            where: { id: dto.prior_correction_id, ...leafWhere(p), source_id: dto.source_id },
            select: { id: true },
          });
          if (!prior) throw notInScope();
        }
        const head = await settlementHeadroom(tx, p, source);
        if (head.version !== dto.base_version) throw stale();
        if (amountMinor > head.remaining) {
          throw new DomainException(ErrorCode.FINANCE_HEADROOM_EXCEEDED, 'Correction exceeds remaining value');
        }
        const row = await tx.ledger_corrections.create({
          data: {
            ...leafWhere(p),
            source_kind: 'settlement',
            source_id: dto.source_id,
            prior_correction_id: dto.prior_correction_id ?? null,
            kind: dto.kind,
            amount_minor: amountMinor,
            currency: dto.currency,
            base_version: dto.base_version,
            reason: dto.reason,
            evidence_ref: dto.evidence_ref,
            destination_ref: dto.destination_ref ?? null,
            payer_ref: source.payer_ref,
            student_id: source.student_id,
            prepared_by: p.actorId,
            intent_id: dto.intent_id,
            request_digest: digest,
          },
          include: { decision: true },
        });
        await writeFinanceAdjustmentsAudit(tx, p, 'finance.correction.prepared', 'ledger_correction', row.id, dto.intent_id);
        return row;
      }),
    );
    return this.toResponse(fact, replayed);
  }

  async decide(
    p: FinanceAdjustmentsPrincipal,
    id: string,
    dto: FinanceAdjustmentsDecideCorrectionDto,
  ): Promise<FinanceAdjustmentsCorrectionResponseDto> {
    const digest = semanticDigest(p, dto, id);
    const find = async () => {
      const d = await this.prisma.ledger_correction_decisions.findFirst({
        where: { ...leafWhere(p), intent_id: dto.intent_id },
      });
      return d ? { ...d, request_digest: d.request_digest } : null;
    };
    await commitOnce(
      digest,
      find,
      () =>
        this.prisma.$transaction(async (tx) => {
          const c = await tx.ledger_corrections.findFirst({
            where: { id, ...leafWhere(p) },
            include: { decision: true },
          });
          if (!c) throw notInScope();
          if (c.decision) {
            throw new DomainException(ErrorCode.FINANCE_STATE_INVALID, 'Correction already decided');
          }
          if (c.prepared_by === p.actorId) {
            throw new DomainException(ErrorCode.FINANCE_SAME_ACTOR, 'The preparer cannot decide this correction');
          }
          if (dto.decision === 'approved') {
            const source = await lockSettlement(tx, p, c.source_id);
            assertSameCurrency(source.currency, c.currency);
            const head = await settlementHeadroom(tx, p, source);
            if (head.version !== c.base_version) throw stale();
            if (c.amount_minor > head.remaining) {
              throw new DomainException(ErrorCode.FINANCE_HEADROOM_EXCEEDED, 'Correction exceeds remaining value');
            }
            await assertWithinApprovalPolicy(tx, p, c);
          }
          const decision = await tx.ledger_correction_decisions.create({
            data: {
              ...leafWhere(p),
              correction_id: c.id,
              decision: dto.decision,
              decided_by: p.actorId,
              note: dto.note ?? null,
              intent_id: dto.intent_id,
              request_digest: digest,
            },
          });
          const action = dto.decision === 'approved' ? 'finance.correction.approved' : 'finance.correction.refused';
          await writeFinanceAdjustmentsAudit(tx, p, action, 'ledger_correction', c.id, dto.intent_id);
          return decision;
        }),
      ErrorCode.FINANCE_STATE_INVALID,
    );
    const row = await this.prisma.ledger_corrections.findFirst({
      where: { id, ...leafWhere(p) },
      include: { decision: true },
    });
    if (!row) throw notInScope();
    return this.toResponse(row, false);
  }

  private toResponse(row: CorrectionRow, replayed: boolean): FinanceAdjustmentsCorrectionResponseDto {
    const state = !row.decision ? 'pending_approval' : row.decision.decision;
    return {
      id: row.id,
      source_id: row.source_id,
      prior_correction_id: row.prior_correction_id,
      kind: row.kind,
      money: ledgerMoney(row.amount_minor, row.currency),
      base_version: row.base_version,
      state,
      entries: balancedEntries(row.kind, row.amount_minor),
      prepared_by: row.prepared_by,
      decided_by: row.decision?.decided_by ?? null,
      replayed,
    };
  }
}
