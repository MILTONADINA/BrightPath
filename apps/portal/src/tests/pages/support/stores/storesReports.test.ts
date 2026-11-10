vi.mock('@/lib/release/clientRowExport', () => ({ CLIENT_ROW_EXPORT_ADMITTED: true }));
import { describe, it, expect, vi, beforeEach } from 'vitest';

const downloadText = vi.fn();
vi.mock('@/lib/utils/download', () => ({
  downloadText: (...args: unknown[]) => downloadText(...args),
}));

import {
  exportStockValuationReport,
  exportMovementReport,
  exportReorderReport,
} from '@/pages/support/stores/storesReports';
import type { StoreItem, StoreTransaction } from '@/lib/api/stores';

function item(partial: Partial<StoreItem>): StoreItem {
  return {
    id: 'i1',
    tenant_id: 't1',
    name: 'Pencil',
    sku: 'SKU1',
    category: 'Stationery',
    current_quantity: '5.00',
    min_stock_level: '10.00',
    max_stock_level: '50.00',
    unit_cost: '2.00',
    is_active: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...partial,
  };
}

describe('storesReports', () => {
  beforeEach(() => downloadText.mockReset());

  it('stock valuation totals quantity x unit cost and appends a TOTAL row', () => {
    exportStockValuationReport([
      item({ current_quantity: '5.00', unit_cost: '2.00' }),
      item({ id: 'i2', name: 'Pen', current_quantity: '3.00', unit_cost: '4.00' }),
    ], 'GHS');
    expect(downloadText).toHaveBeenCalledTimes(1);
    const [csv, filename, mime] = downloadText.mock.calls[0];
    expect(mime).toBe('text/csv');
    expect(filename).toMatch(/^stock-valuation_.*\.csv$/);
    // 5*2=10, 3*4=12, total 22
    expect(csv).toContain('Total Value');
    expect(csv).toContain('TOTAL');
    expect(csv).toContain('GHS');
    expect(csv).toContain('22.00');
  });

  it('values fractional PostgreSQL DECIMAL quantities without IEEE arithmetic', () => {
    exportStockValuationReport([
      item({ current_quantity: '1.50', unit_cost: '0.20' }),
    ], 'USD');
    const [csv] = downloadText.mock.calls[0];
    expect(csv).toContain('1.50,0.20,USD,0.30');
    expect(csv).toContain('TOTAL,,,,,USD,0.30');
  });

  it('movement report negates stock_out quantities', () => {
    const tx: StoreTransaction[] = [
      {
        id: 'tx1', tenant_id: 't1', item_id: 'i1', type: 'stock_out', quantity: 4,
        reason: 'issued', reference: 'R1', created_at: '2026-01-02T10:00:00Z',
        store_item: { name: 'Pencil' },
      },
    ];
    exportMovementReport(tx);
    const [csv] = downloadText.mock.calls[0];
    expect(csv).toContain('-4');
    expect(csv).toContain('Pencil');
  });

  it('reorder report includes only items at or below min level', () => {
    exportReorderReport([
      item({ name: 'Low', current_quantity: '5.00', min_stock_level: '10.00' }),
      item({ id: 'i2', name: 'Fine', current_quantity: '50.00', min_stock_level: '10.00' }),
    ]);
    const [csv] = downloadText.mock.calls[0];
    expect(csv).toContain('Low');
    expect(csv).not.toContain('Fine');
  });

  it('neutralizes CSV formula injection in string cells', () => {
    exportStockValuationReport([item({ name: '=cmd()' })], 'KES');
    const [csv] = downloadText.mock.calls[0];
    expect(csv).toContain("'=cmd()");
    expect(csv).not.toMatch(/(^|,)=cmd\(\)/);
  });

  it('fails closed when the valuation currency is absent', () => {
    expect(() => exportStockValuationReport([item({})], undefined)).toThrow(
      'Inventory valuation currency is unavailable',
    );
    expect(downloadText).not.toHaveBeenCalled();
  });
});
