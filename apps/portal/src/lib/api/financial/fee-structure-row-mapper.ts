import type { FeeStructure } from './types';
import { toExactMoneyString } from '@/lib/exact-money';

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
    return { ...row, amount: toExactMoneyString(row.amount, 'fee structure amount') };
}

export function mapFeeStructureRows(
    rows: RawFeeStructureListWireRow[],
): FeeStructure[] {
    return rows.map(mapFeeStructureRow);
}
