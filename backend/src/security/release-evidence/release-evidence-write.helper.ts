/** FR-023: what the writing transaction decides before its first write. */
import type { Prisma } from '@prisma/client';
import type {
  RecordReleaseEvidenceDto,
  ReleaseEvidenceRecordDto,
} from './record-release-evidence.dto';
import type { ReleaseEvidenceProducer } from './release-evidence-producer.port';
import {
  assertSupersedable,
  RECORD_SELECT,
  releaseBinding,
  replayOrRefuse,
} from './release-evidence-record.helper';

/** One writer per intent at a time, until the transaction ends. */
export async function lockIntent(
  tx: Prisma.TransactionClient,
  intentId: string,
): Promise<void> {
  const key = `release-evidence-intent:${intentId}`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
}

export async function planRecord(
  tx: Prisma.TransactionClient,
  dto: RecordReleaseEvidenceDto,
  producer: ReleaseEvidenceProducer,
  requestDigest: string,
): Promise<
  { replay: ReleaseEvidenceRecordDto } | { catalogue_digest: string }
> {
  const stored = await tx.release_evidence.findUnique({
    where: { intent_id: dto.intent_id },
    select: RECORD_SELECT,
  });
  if (stored)
    return { replay: replayOrRefuse(stored, requestDigest, producer) };
  const { catalogue_digest } = await releaseBinding(tx, dto);
  const { supersedes_id } = dto;
  if (supersedes_id)
    await assertSupersedable(tx, { ...dto, supersedes_id }, catalogue_digest);
  return { catalogue_digest };
}
