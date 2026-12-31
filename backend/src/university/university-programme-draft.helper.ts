import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
export interface ProgrammeVersionRow {
  programme_key: string;
  organization_id: string;
  version: number;
}

export type ProgrammeDraftRefusal =
  | 'stale_base'
  | 'cross_leaf_reference'
  | 'rule_provenance_missing'
  | 'invalid_interval';

/** Maps each programme validator refusal to its coded HTTP error. */
export const PROGRAMME_DRAFT_REFUSALS: Record<
  ProgrammeDraftRefusal,
  () => ConflictException | UnprocessableEntityException
> = {
  stale_base: () =>
    new ConflictException({
      code: 'STALE_PROGRAMME_BASE',
      message: 'The programme changed since it was read',
    }),
  cross_leaf_reference: () =>
    new UnprocessableEntityException({
      code: 'PROGRAMME_COMPONENT_CROSS_LEAF',
      message: 'A component course belongs to another school',
    }),
  rule_provenance_missing: () =>
    new UnprocessableEntityException({
      code: 'PROGRAMME_RULE_PROVENANCE_MISSING',
      message: 'Every rule reference needs provenance; none is inferred',
    }),
  invalid_interval: () =>
    new UnprocessableEntityException({
      code: 'PROGRAMME_INTERVAL_INVALID',
      message: 'effective_to must not precede effective_from',
    }),
};

/** Latest version per programme key (the leaf history is already scoped by the caller). */
export function latestProgrammeByKey(
  rows: ProgrammeVersionRow[],
): Map<string, ProgrammeVersionRow> {
  const latest = new Map<string, ProgrammeVersionRow>();
  for (const row of rows) {
    const current = latest.get(row.programme_key);
    if (!current || row.version > current.version) {
      latest.set(row.programme_key, row);
    }
  }
  return latest;
}

export interface ProgrammeDraftWriteResult {
  status: 'applied' | 'replayed';
  programme_key: string;
  organization_id: string;
  version: number;
}

export function programmeDraftResult(
  row: { programme_key: string; organization_id: string; version: number },
  status: 'applied' | 'replayed',
): ProgrammeDraftWriteResult {
  return {
    status,
    programme_key: row.programme_key,
    organization_id: row.organization_id,
    version: row.version,
  };
}

export const programmeDraftChanged = () =>
  new ConflictException({
    code: 'PROGRAMME_DRAFT_CHANGED_CONCURRENTLY',
    message: 'The programme draft changed concurrently; re-read and retry',
  });
