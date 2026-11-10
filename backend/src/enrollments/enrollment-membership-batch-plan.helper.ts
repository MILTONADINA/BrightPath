import { createHash } from 'crypto';
import type { MembershipRefusalReason } from './enrollment-membership-rules';
import type { CreateMembershipBatchRowDto } from './dto/membership-batch.dto';

/** Memberships committed per Serializable transaction (each item is several reads and a write). */
export const MEMBERSHIP_BATCH_CHUNK_SIZE = 10;

/** Why one membership item was not written. `intent_conflict`: the intent was recorded with other data. */
export type MembershipBatchRefusal =
  MembershipRefusalReason | 'intent_conflict';

export type MembershipBatchOutcome =
  | {
      row: number;
      intent_id: string;
      outcome: 'created' | 'already_recorded' | 'already_member';
      enrollment_id: string;
    }
  | {
      row: number;
      intent_id: string;
      outcome: 'refused';
      reason: MembershipBatchRefusal;
    };

export interface MembershipBatchResult {
  created: number;
  already_recorded: number;
  already_member: number;
  refused: number;
  memberships: MembershipBatchOutcome[];
}

export interface MembershipBatchRowError {
  row: number;
  field: string;
  message: string;
}

/** Intent ids repeated inside one request. A later repeat fails the whole batch. */
export function checkMembershipBatchWithinBatch(
  rows: CreateMembershipBatchRowDto[],
): MembershipBatchRowError[] {
  const seen = new Set<string>();
  const errors: MembershipBatchRowError[] = [];
  rows.forEach((row, index) => {
    const intent = row.intent_id.toLowerCase();
    if (seen.has(intent)) {
      errors.push({
        row: index,
        field: 'intent_id',
        message: 'intent_id is repeated in this batch',
      });
    }
    seen.add(intent);
  });
  return errors;
}

/**
 * Digest of the fields one intent commits to. A replayed intent is already
 * recorded only when the digest matches; the same intent id with a different
 * membership is refused rather than redirected to another row.
 */
export function membershipPayloadDigest(
  row: CreateMembershipBatchRowDto,
): string {
  const canonical = JSON.stringify([
    row.student_id.toLowerCase(),
    row.class_section_id.toLowerCase(),
    row.academic_year_id.toLowerCase(),
  ]);
  return createHash('sha256').update(canonical).digest('hex');
}

/** One validated membership item, ready for the commit phase. */
export interface PreparedMembershipRow {
  row: number;
  intentId: string;
  payloadDigest: string;
  studentId: string;
  classSectionId: string;
  academicYearId: string;
}

export function prepareMembershipRows(
  rows: CreateMembershipBatchRowDto[],
): PreparedMembershipRow[] {
  return rows.map((row, index) => ({
    row: index,
    intentId: row.intent_id.toLowerCase(),
    payloadDigest: membershipPayloadDigest(row),
    studentId: row.student_id.toLowerCase(),
    classSectionId: row.class_section_id.toLowerCase(),
    academicYearId: row.academic_year_id.toLowerCase(),
  }));
}

export function chunkMembershipRows<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export function summarizeMembershipBatch(
  outcomes: MembershipBatchOutcome[],
): MembershipBatchResult {
  const memberships = [...outcomes].sort((a, b) => a.row - b.row);
  const result: MembershipBatchResult = {
    created: 0,
    already_recorded: 0,
    already_member: 0,
    refused: 0,
    memberships,
  };
  for (const item of memberships) {
    if (item.outcome === 'refused') result.refused += 1;
    else if (item.outcome === 'created') result.created += 1;
    else if (item.outcome === 'already_recorded') result.already_recorded += 1;
    else result.already_member += 1;
  }
  return result;
}
