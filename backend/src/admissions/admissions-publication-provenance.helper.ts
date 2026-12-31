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

/** The stored form: one typed column per evidence field, in the signed order. */
export function provenanceData(dto: PublicationProvenance) {
  const evidence = dto.evidence_provenance;
  return {
    reason: dto.reason,
    effective_from: new Date(dto.effective_from),
    effective_to: dto.effective_to === null ? null : new Date(dto.effective_to),
    evidence_references: evidence.map((e) => e.reference),
    evidence_source_refs: evidence.map((e) => e.source_ref),
    // A uuid column reads back in lower case.
    evidence_recorded_by: evidence.map((e) => e.recorded_by.toLowerCase()),
    evidence_recorded_at: evidence.map((e) => new Date(e.recorded_at)),
  };
}

const sameList = <T>(stored: T[], signed: T[]) =>
  stored.length === signed.length &&
  stored.every((value, i) => value === signed[i]);
const times = (values: Date[]) => values.map((value) => value.getTime());

export function sameProvenance(
  row: {
    reason: string | null;
    effective_from: Date | null;
    effective_to: Date | null;
    evidence_references: string[];
    evidence_source_refs: string[];
    evidence_recorded_by: string[];
    evidence_recorded_at: Date[];
  },
  dto: PublicationProvenance,
): boolean {
  const data = provenanceData(dto);
  return (
    row.reason === data.reason &&
    row.effective_from?.getTime() === data.effective_from.getTime() &&
    (row.effective_to?.getTime() ?? null) ===
      (data.effective_to?.getTime() ?? null) &&
    sameList(row.evidence_references, data.evidence_references) &&
    sameList(row.evidence_source_refs, data.evidence_source_refs) &&
    sameList(row.evidence_recorded_by, data.evidence_recorded_by) &&
    sameList(times(row.evidence_recorded_at), times(data.evidence_recorded_at))
  );
}
