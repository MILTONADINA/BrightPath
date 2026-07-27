import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../backend-api-client', () => ({
    backendApi: {
        get: vi.fn(),
        post: vi.fn(),
        patch: vi.fn(),
    },
}));

import { backendApi } from '../backend-api-client';
import {
    createFeeStructure,
    fetchFeeStructures,
    updateFeeStructure,
} from './invoices';
import type {
    RawFeeStructureListWireRow,
    RawFeeStructureWireRow,
} from './fee-structure-row-mapper';

const rawRow: RawFeeStructureWireRow = {
    id: 'fee-1',
    tenant_id: 'tenant-1',
    organization_id: null,
    academic_year_id: 'year-1',
    name: 'Tuition',
    category: 'tuition',
    amount: '1000.00',
    billing_frequency: 'per_term',
    grade_level_id: null,
    is_mandatory: true,
    is_active: true,
    created_at: '2026-07-26T08:00:00.000Z',
    updated_at: '2026-07-26T08:00:00.000Z',
    fee_type: null,
    deleted_at: null,
};

describe('fee structure Decimal response mapping', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('normalizes list amounts before totals are calculated', async () => {
        const listRow: RawFeeStructureListWireRow = {
            ...rawRow,
            grade_levels: null,
        };
        vi.mocked(backendApi.get).mockResolvedValueOnce({ data: [listRow] } as never);

        const result = await fetchFeeStructures();

        expect(result[0].amount).toBe(1000);
    });

    it('normalizes the created row amount', async () => {
        vi.mocked(backendApi.post).mockResolvedValueOnce({ data: rawRow } as never);

        const result = await createFeeStructure({
            academic_year_id: 'year-1',
            name: 'Tuition',
            category: 'tuition',
            amount: 1000,
            billing_frequency: 'per_term',
        });

        expect(result.amount).toBe(1000);
    });

    it('normalizes the updated row amount', async () => {
        vi.mocked(backendApi.patch).mockResolvedValueOnce({ data: rawRow } as never);

        const result = await updateFeeStructure('fee-1', { amount: 1000 });

        expect(result.amount).toBe(1000);
    });
});
