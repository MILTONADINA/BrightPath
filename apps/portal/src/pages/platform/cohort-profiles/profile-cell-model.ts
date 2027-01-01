export const DIMENSIONS = [
  'country', 'institution', 'locale', 'device', 'identity', 'provider', 'journey', 'data_owner',
] as const;

export interface Cell {
  dimension: string;
  subject: string;
  label: string;
  status: string;
  evidence_ref?: string;
  owner?: string;
}

export const named = (cell: Cell) => `${cell.dimension} · ${cell.subject}`;

/** A withdrawal is a new version in which nothing is available. */
export const withdrawn = (cells: Cell[]): Cell[] =>
  cells.map(({ evidence_ref: _evidence, ...cell }) => ({ ...cell, status: 'UNAVAILABLE' }));
