import type { FeeStructure } from './types';

export type RawFeeStructureWireRow = Omit<FeeStructure, 'amount'> & {
    amount: string;
    fee_type: string | null;
    deleted_at: string | null;
};

export type RawFeeStructureListWireRow = RawFeeStructureWireRow & {
    grade_levels: Record<string, unknown> | null;
};

export function mapFeeStructureRow(
    row: RawFeeStructureWireRow | FeeStructure,
): FeeStructure {
    // Prisma Decimal is a JSON string. Leaving it unchanged makes `sum +
    // amount` concatenate fee totals, e.g. KES 01000.00500.00.
    if (typeof row.amount !== 'string') return row as FeeStructure;
    return { ...row, amount: Number(row.amount) };
}

export function mapFeeStructureRows(
    rows: RawFeeStructureListWireRow[],
): FeeStructure[] {
    return rows.map(mapFeeStructureRow);
}
