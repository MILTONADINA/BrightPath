import { Injectable } from '@nestjs/common';
import type {
  ledger_correction_decisions,
  ledger_corrections,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import {
  FinanceAdjustmentsCorrectionResponseDto,
  FinanceAdjustmentsDecideCorrectionDto,
  FinanceAdjustmentsPrepareCorrectionDto,
} from './dto/finance-adjustments-correction.dto';
import {
  assertSameCurrency,
  ledgerMoney,
  toMinorUnits,
} from './finance-adjustments-money.helper';
import {
  commitOnce,
  semanticDigest,
  writeFinanceAdjustmentsAudit,
} from './finance-adjustments-intent.helper';
import { leafWhere, notInScope } from './finance-adjustments-scope.helper';
import {
  balancedEntries,
  lockSettlement,
  settlementHeadroom,
} from './finance-corrections-headroom.helper';
import {
  decideCorrectionInTx,
  stale,
} from './finance-corrections-decide.helper';

type CorrectionRow = ledger_corrections & {
  decision: ledger_correction_decisions | null;
};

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
      throw new DomainException(
        ErrorCode.FINANCE_AMOUNT_NOT_REPRESENTABLE,
        'Amount must be greater than zero',
      );
    }
    const digest = semanticDigest(p, dto);
    const find = () =>
      this.prisma.ledger_corrections.findFirst({
        where: { ...leafWhere(p), intent_id: dto.intent_id },
        include: { decision: true },
      });
    const { fact, replayed } = await commitOnce<CorrectionRow>(
      digest,
      find,
      () =>
        this.prisma.$transaction(async (tx) => {
          const source = await lockSettlement(tx, p, dto.source_id);
          assertSameCurrency(source.currency, dto.currency);
          if (dto.prior_correction_id) {
            const prior = await tx.ledger_corrections.findFirst({
              where: {
                id: dto.prior_correction_id,
                ...leafWhere(p),
                source_id: dto.source_id,
              },
              select: { id: true },
            });
            if (!prior) throw notInScope();
          }
          const head = await settlementHeadroom(tx, p, source);
          if (head.version !== dto.base_version) throw stale();
          if (amountMinor > head.remaining) {
            throw new DomainException(
              ErrorCode.FINANCE_HEADROOM_EXCEEDED,
              'Correction exceeds remaining value',
            );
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
              payer_ref:
                dto.payer_text === undefined ? source.payer_ref : null,
              payer_text: dto.payer_text ?? source.payer_text,
              student_id: source.student_id,
              prepared_by: p.actorId,
              intent_id: dto.intent_id,
              request_digest: digest,
            },
            include: { decision: true },
          });
          await writeFinanceAdjustmentsAudit(
            tx,
            p,
            'finance.correction.prepared',
            'ledger_correction',
            row.id,
            dto.intent_id,
          );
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
        this.prisma.$transaction((tx) =>
          decideCorrectionInTx(tx, p, id, dto, digest),
        ),
      ErrorCode.FINANCE_STATE_INVALID,
    );
    const row = await this.prisma.ledger_corrections.findFirst({
      where: { id, ...leafWhere(p) },
      include: { decision: true },
    });
    if (!row) throw notInScope();
    return this.toResponse(row, false);
  }

  private toResponse(
    row: CorrectionRow,
    replayed: boolean,
  ): FinanceAdjustmentsCorrectionResponseDto {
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
