import { Prisma } from '@prisma/client';

export interface PublicationProvenance {
  reason: string;
  effective_from: string;
  effective_to: string | null;
  evidence_provenance: {
    reference: string;
    source_ref: string;
    recorded_by: string;
    recorded_at: string;
  }[];
}

const text = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const instant = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) &&
  Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString() === value;

export function validProvenance(dto: PublicationProvenance): boolean {
  return (
    text(dto.reason, 2000) &&
    instant(dto.effective_from) &&
    (dto.effective_to === null ||
      (instant(dto.effective_to) && dto.effective_to > dto.effective_from)) &&
    Array.isArray(dto.evidence_provenance) &&
    dto.evidence_provenance.length > 0 &&
    dto.evidence_provenance.length <= 100 &&
    dto.evidence_provenance.every(
      (e) =>
        e !== null &&
        typeof e === 'object' &&
        text(e.reference, 240) &&
        text(e.source_ref, 240) &&
        typeof e.recorded_by === 'string' &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          e.recorded_by,
        ) &&
        instant(e.recorded_at),
    )
  );
}

export function provenanceData(dto: PublicationProvenance) {
  return {
    reason: dto.reason,
    effective_from: new Date(dto.effective_from),
    effective_to: dto.effective_to === null ? null : new Date(dto.effective_to),
    evidence_provenance: dto.evidence_provenance.map((e) => ({
      reference: e.reference,
      source_ref: e.source_ref,
      recorded_by: e.recorded_by,
      recorded_at: e.recorded_at,
    })),
  };
}

export function sameProvenance(
  row: {
    reason: string | null;
    effective_from: Date | null;
    effective_to: Date | null;
    evidence_provenance: Prisma.JsonValue | null;
  },
  dto: PublicationProvenance,
): boolean {
  const data = provenanceData(dto);
  // JSONB object key order is not significant; array order remains exact.
  return (
    row.reason === data.reason &&
    row.effective_from?.getTime() === data.effective_from.getTime() &&
    (row.effective_to?.getTime() ?? null) ===
      (data.effective_to?.getTime() ?? null) &&
    Array.isArray(row.evidence_provenance) &&
    row.evidence_provenance.length === data.evidence_provenance.length &&
    row.evidence_provenance.every((e, i) => {
      const expected = data.evidence_provenance[i];
      return (
        e !== null &&
        typeof e === 'object' &&
        !Array.isArray(e) &&
        Object.keys(e).length === 4 &&
        Object.entries(expected).every(([k, v]) => e[k] === v)
      );
    })
  );
}
