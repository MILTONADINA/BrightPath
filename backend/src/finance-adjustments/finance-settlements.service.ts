import { Injectable } from '@nestjs/common';
import type { ledger_settlements } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import {
  FinanceAdjustmentsRecordSettlementDto,
  FinanceAdjustmentsSettlementResponseDto,
  SETTLEMENT_NAMESPACE,
} from './dto/finance-adjustments-settlement.dto';
import { ledgerMoney, toMinorUnits } from './finance-adjustments-money.helper';
import {
  commitOnce,
  semanticDigest,
  writeFinanceAdjustmentsAudit,
} from './finance-adjustments-intent.helper';
import {
  assertLearnerInLeaf,
  assertObligationMatches,
  assertPayerForLearner,
  leafWhere,
  notInScope,
} from './finance-adjustments-scope.helper';
import { settlementHeadroom } from './finance-corrections-headroom.helper';
import { fenceFinanceEffect } from './finance-effect-fence-helper';
import {
  collectionAmount,
  manualUnallocatedMinor,
  writeManualCollectionFact,
} from './finance-settlement-projection.helper';
import {
  resolveSettlementCustodyHolder,
  type SettlementCustodyIdentity,
} from './finance-settlement-custody-holder.helper';

/**
 * BP-FIN-MANUAL-SETTLEMENT-001 / US-18.1. Records one cash or bank settlement
 * fact and, atomically, its collection-ledger fact under the same id so it is
 * allocatable (F19 FR-022) and reversible (FR-028). Append-only: there is no update or delete path here, and the response
 * carries no provider status. Uniqueness (tenant, kind, reference) and
 * (tenant, intent_id) are enforced in the database; a lost unique race replays
 * the winner or answers 409.
 */
@Injectable()
export class FinanceSettlementsService {
  constructor(private readonly prisma: PrismaService) {}

  async record(
    p: FinanceAdjustmentsPrincipal,
    dto: FinanceAdjustmentsRecordSettlementDto,
    holderIdentity: SettlementCustodyIdentity = 'staff_id',
  ): Promise<FinanceAdjustmentsSettlementResponseDto> {
    if (SETTLEMENT_NAMESPACE[dto.kind] !== dto.reference_namespace) {
      throw new DomainException(
        ErrorCode.FINANCE_PROVENANCE_REQUIRED,
        'Reference namespace does not belong to this settlement kind',
      );
    }
    const amountMinor = toMinorUnits(dto.amount, dto.currency);
    if (amountMinor <= 0n) {
      throw new DomainException(
        ErrorCode.FINANCE_AMOUNT_NOT_REPRESENTABLE,
        'Amount must be greater than zero',
      );
    }
    collectionAmount(amountMinor, dto.currency);
    const digest = semanticDigest(p, dto);
    const findExisting = () =>
      this.prisma.ledger_settlements.findFirst({
        where: { ...leafWhere(p), intent_id: dto.intent_id },
      });
    const { fact, replayed } = await commitOnce(digest, findExisting, () =>
      this.prisma.$transaction(async (tx) => {
        await fenceFinanceEffect(tx, p);
        await assertLearnerInLeaf(tx, p, dto.student_id);
        // PAYER-TEXT-1: a text payer names nobody; only the legacy
        // guardian reference has a relationship to prove.
        if (dto.payer_ref !== undefined) {
          await assertPayerForLearner(tx, p, dto.student_id, dto.payer_ref);
        }
        if (dto.proposed_obligation_id) {
          await assertObligationMatches(
            tx,
            p,
            dto.proposed_obligation_id,
            dto.student_id,
            dto.currency,
          );
        }
        const custodyHolderId = await resolveSettlementCustodyHolder(
          tx,
          p,
          dto.custody_holder_id,
          holderIdentity,
        );
        const row = await tx.ledger_settlements.create({
          data: {
            ...leafWhere(p),
            kind: dto.kind,
            reference_namespace: dto.reference_namespace,
            reference: dto.reference,
            student_id: dto.student_id,
            payer_ref: dto.payer_ref ?? null,
            payer_text: dto.payer_text ?? null,
            captured_on: new Date(`${dto.captured_on}T00:00:00.000Z`),
            amount_minor: amountMinor,
            currency: dto.currency,
            custody_evidence_ref: dto.custody_evidence_ref,
            custody_holder_id: custodyHolderId,
            proposed_obligation_id: dto.proposed_obligation_id ?? null,
            recorded_by: p.actorId,
            intent_id: dto.intent_id,
            request_digest: digest,
          },
        });
        // Same transaction, same id: the fact FR-022 allocation and FR-028
        // reversal resolve, sharing one settlement headroom.
        await writeManualCollectionFact(tx, row);
        await writeFinanceAdjustmentsAudit(
          tx,
          p,
          'finance.settlement.recorded',
          'ledger_settlement',
          row.id,
          dto.intent_id,
        );
        return row;
      }),
    );
    return this.toResponse(fact, replayed);
  }

  async get(
    p: FinanceAdjustmentsPrincipal,
    id: string,
  ): Promise<FinanceAdjustmentsSettlementResponseDto> {
    const row = await this.prisma.ledger_settlements.findFirst({
      where: { id, ...leafWhere(p) },
    });
    if (!row) throw notInScope();
    return this.toResponse(
      row,
      false,
      await manualUnallocatedMinor(this.prisma, p, row),
    );
  }

  private toResponse(
    row: ledger_settlements,
    replayed: boolean,
    unallocatedMinor: bigint = row.amount_minor,
  ): FinanceAdjustmentsSettlementResponseDto {
    // Allocation is Feature 19 (FR-022): a read reports the collection ledger's
    // unapplied remainder; a fresh recording has applied nothing yet.
    return {
      id: row.id,
      kind: row.kind,
      reference_namespace: row.reference_namespace,
      reference: row.reference,
      student_id: row.student_id,
      payer_ref: row.payer_ref,
      payer_text: row.payer_text,
      captured_on: row.captured_on.toISOString().slice(0, 10),
      money: ledgerMoney(row.amount_minor, row.currency),
      proposed_obligation_id: row.proposed_obligation_id,
      unallocated: ledgerMoney(unallocatedMinor, row.currency),
      intent_id: row.intent_id,
      replayed,
      created_at: row.created_at.toISOString(),
    };
  }

  /** Remaining exact headroom (settled minus approved corrections). */
  async headroom(p: FinanceAdjustmentsPrincipal, id: string) {
    const row = await this.prisma.ledger_settlements.findFirst({
      where: { id, ...leafWhere(p) },
      select: { id: true, amount_minor: true, currency: true },
    });
    if (!row) throw notInScope();
    const remaining = await settlementHeadroom(this.prisma, p, row);
    return ledgerMoney(remaining.remaining, row.currency);
  }
}
