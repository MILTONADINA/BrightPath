import {
  ConflictException,
  ForbiddenException,
  HttpException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConductOutcomeObligationDto } from '../dto/conduct-outcome-obligation.dto';
import { logConductDenial } from './conduct-purpose-access.helper';
import {
  ConductObligationRefusal,
  OBLIGATION_REFUSAL_STATUS,
} from './conduct-outcome-obligation.policy';

export const OBLIGATION_OPERATION_ID = 'conduct.outcome.obligation.link';
export const OBLIGATION_INTENT_REUSED =
  'intent_id was already used for another request';

export interface ObligationRow {
  id: string;
  sanction_id: string;
  obligation_kind: string;
  linked_record_id: string;
  approved_by: string;
  request_digest: string;
  created_at: Date;
}

export const OBLIGATION_SELECT = {
  id: true,
  sanction_id: true,
  obligation_kind: true,
  linked_record_id: true,
  approved_by: true,
  request_digest: true,
  created_at: true,
} as const;

export function presentObligation(
  row: ObligationRow,
  replayed: boolean,
): ConductOutcomeObligationDto {
  return {
    obligation_id: row.id,
    outcome_id: row.sanction_id,
    obligation_kind: row.obligation_kind,
    linked_record_id: row.linked_record_id,
    approved_by: row.approved_by,
    created_at: row.created_at.toISOString(),
    replayed,
  };
}

/** A replay of the same intent and body returns the stored link; else 409. */
export function replayOrConflict(
  row: ObligationRow,
  digest: string,
): ConductOutcomeObligationDto {
  if (row.request_digest !== digest) {
    throw new ConflictException({
      code: 'DUPLICATE_INTENT_DIFFERENT_BODY',
      message: OBLIGATION_INTENT_REUSED,
    });
  }
  return presentObligation(row, true);
}

function toHttp(refusal: ConductObligationRefusal): HttpException {
  const body = { code: refusal.code, message: refusal.message };
  switch (OBLIGATION_REFUSAL_STATUS[refusal.code]) {
    case 403:
      return new ForbiddenException(body);
    case 404:
      return new NotFoundException(body);
    case 409:
      return new ConflictException(body);
    default:
      return new UnprocessableEntityException(body);
  }
}

/**
 * Run an obligation policy check; a refusal is logged (class and hashed case
 * reference only) and mapped to its typed HTTP error before any write.
 */
export function runObligationGate(gate: () => void, caseRef: string): void {
  try {
    gate();
  } catch (error) {
    if (error instanceof ConductObligationRefusal) {
      logConductDenial(OBLIGATION_OPERATION_ID, 'outcome', error.code, caseRef);
      throw toHttp(error);
    }
    throw error;
  }
}
