import { HttpException, HttpStatus } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ConductHearingReceiptViewDto } from '../dto/conduct-case-list.dto';
import { assertHearingReceiptsBind } from './conduct-hearing-receipt.gate';
import { assertEveryAllegationDecided } from './conduct-allegation-finalize.gate';
import { assertConductRightsGovern } from './conduct-rights.gate';

/**
 * FR-010 / US-60.4: evaluate whether a hearing would currently be admitted for
 * finalization by running the SAME gates POST /disciplinary/hearings/:id/outcome
 * runs (disciplinary-hearing-outcome.helper.ts), in the same order, without any
 * write. The rule is never re-implemented here, so the read cannot drift from
 * the enforcing path. The outcome text is not known on a read, so only the
 * outcome-independent part of the rights gate is evaluated.
 */
export interface FinalizeEvaluation {
  allowed: boolean;
  code: string | null;
  reason: string | null;
}

const UNPROCESSABLE_ENTITY: number = HttpStatus.UNPROCESSABLE_ENTITY;

function refusalOf(error: unknown): FinalizeEvaluation | null {
  if (!(error instanceof HttpException)) return null;
  if (error.getStatus() !== UNPROCESSABLE_ENTITY) return null;
  const body = error.getResponse();
  const record =
    typeof body === 'object' && body !== null
      ? (body as Record<string, unknown>)
      : {};
  return {
    allowed: false,
    code: typeof record.code === 'string' ? record.code : 'FINALIZE_REFUSED',
    reason:
      typeof record.message === 'string'
        ? record.message
        : 'The hearing cannot be finalized yet',
  };
}

export async function evaluateFinalizeGates(
  prisma: PrismaService,
  tenantId: string,
  hearing: {
    id: string;
    incidentId: string;
    hearingDate: Date;
    isFinal: boolean;
  },
): Promise<FinalizeEvaluation> {
  if (hearing.isFinal) {
    return {
      allowed: false,
      code: 'ALREADY_FINALIZED',
      reason: 'The hearing outcome has already been finalized',
    };
  }
  try {
    await assertHearingReceiptsBind(
      prisma,
      tenantId,
      hearing.id,
      hearing.hearingDate,
    );
    await assertEveryAllegationDecided(
      prisma,
      tenantId,
      hearing.id,
      hearing.incidentId,
    );
    await assertConductRightsGovern(prisma, tenantId, {
      incidentId: hearing.incidentId,
      hearingId: hearing.id,
      outcomes: [],
    });
  } catch (error) {
    const refusal = refusalOf(error);
    if (refusal) return refusal;
    throw error;
  }
  return { allowed: true, code: null, reason: null };
}

export interface ReceiptRow {
  id: string;
  receipt_kind: string;
  party_role: string | null;
  accessible: boolean;
  delivered_on: Date | null;
  created_at: Date;
}

/** Wire view of a receipt; a DATE column is sent as its YYYY-MM-DD day. */
export function toReceiptView(row: ReceiptRow): ConductHearingReceiptViewDto {
  return {
    id: row.id,
    receipt_kind: row.receipt_kind,
    party_role: row.party_role,
    accessible: row.accessible,
    delivered_on: row.delivered_on
      ? row.delivered_on.toISOString().slice(0, 10)
      : null,
    created_at: row.created_at.toISOString(),
  };
}
