/**
 * Feature 55 US-55.5: the catalogue list, the record view, the stored intent and
 * the one-current-record slot.
 */
import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import type { RecordOperatorEvidenceDto } from './operator-evidence.dto';

export const REFERENCE_PREFIX = 'sha256:';

export const operationIds = (): string[] =>
  [
    ...new Set(RELEASE_CATALOGUE_ENTRIES.map((e) => e.catalogue_operation_id)),
  ].sort();

export interface LinkRow {
  id: string;
  operation_id: string;
  link_kind: string;
  evidence_kind: string | null;
  declared_evidence_kinds: string[];
  reference: string;
  artifact_digest: string | null;
  recorded_at: Date;
}

export const view = (link: LinkRow, current: string | null) => ({
  id: link.id,
  link_kind: link.link_kind,
  evidence_kind: link.evidence_kind,
  result_digest: link.reference.slice(REFERENCE_PREFIX.length),
  recorded_at: link.recorded_at.toISOString(),
  current_build: current !== null && link.artifact_digest === current,
});

export function assertCatalogued(operationId: string): void {
  if (!operationIds().includes(operationId))
    throw new UnprocessableEntityException({
      code: 'OPERATION_EVIDENCE_OPERATION_UNKNOWN',
    });
}

export async function replayed(
  tx: Prisma.TransactionClient,
  dto: RecordOperatorEvidenceDto,
  requestDigest: string,
  current: string,
) {
  const prior = await tx.operation_evidence_operator_records.findUnique({
    where: { intent_id: dto.intent_id },
    include: { link: true },
  });
  if (!prior) return null;
  if (prior.request_digest !== requestDigest)
    throw new ConflictException({
      code: 'OPERATION_EVIDENCE_STALE_OR_REUSED',
    });
  return { record: view(prior.link, current), replayed: true };
}

/** One current record per operation, kind and build: name it or be refused. */
export async function assertSlot(
  tx: Prisma.TransactionClient,
  dto: RecordOperatorEvidenceDto,
  current: string,
): Promise<void> {
  const held = await tx.operation_evidence_links.findFirst({
    where: {
      operation_id: dto.operation_id,
      link_kind: dto.link_kind,
      evidence_kind: dto.evidence_kind ?? null,
      artifact_digest: current,
      operator_record: { is: { successor: { is: null } } },
    },
    select: { id: true },
  });
  if ((held?.id ?? null) !== (dto.supersedes_id ?? null))
    throw new ConflictException({
      code: 'OPERATION_EVIDENCE_STALE_OR_REUSED',
    });
}
