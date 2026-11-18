import type { transcript_award_decisions } from '@prisma/client';
import type { TranscriptAwardDecisionResponseDto } from './dto/transcript-recognition-response.dto';

/**
 * recorded_seq is a Postgres bigint (Prisma BigInt). JSON.stringify throws on
 * a BigInt, so the row is mapped to its wire shape with the sequence as a
 * decimal string (int64 is not safe in a JSON number).
 */
export function toAwardDecisionWire(
  row: transcript_award_decisions,
): TranscriptAwardDecisionResponseDto {
  return { ...row, recorded_seq: row.recorded_seq.toString() };
}
