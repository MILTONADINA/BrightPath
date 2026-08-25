import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

import { useInvoiceFiltering } from '@/hooks/useInvoiceFiltering';

const sampleInvoices = [
  {
    invoice_number: 'INV-001',
    tenant_name: 'Nairobi Academy',
    notes: 'Term 1 fees',
    status: 'paid',
    created_at: new Date().toISOString(),
    total_amount: '15000.00',
  },
  {
    invoice_number: 'INV-002',
    tenant_name: 'Mombasa School',
    notes: 'Annual subscription',
    status: 'pending',
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 40).toISOString(), // 40 days ago
    total_amount: '5000.00',
  },
];

describe('useInvoiceFiltering', () => {
  it('returns all invoices when no filters set', () => {
    const { result } = renderHook(() => useInvoiceFiltering(sampleInvoices, {}));
    expect(result.current).toHaveLength(2);
  });

  it('filters by search term matching invoice_number', () => {
    const { result } = renderHook(() =>
      useInvoiceFiltering(sampleInvoices, { search: 'INV-001' })
    );
    expect(result.current).toHaveLength(1);
    expect(result.current[0].invoice_number).toBe('INV-001');
  });

  it('filters by search term matching tenant_name', () => {
    const { result } = renderHook(() =>
      useInvoiceFiltering(sampleInvoices, { search: 'mombasa' })
    );
    expect(result.current).toHaveLength(1);
    expect(result.current[0].tenant_name).toBe('Mombasa School');
  });

  it('filters by status', () => {
    const { result } = renderHook(() =>
      useInvoiceFiltering(sampleInvoices, { status: 'paid' })
    );
    expect(result.current).toHaveLength(1);
    expect(result.current[0].status).toBe('paid');
  });

  it('returns all when status is "all"', () => {
    const { result } = renderHook(() =>
      useInvoiceFiltering(sampleInvoices, { status: 'all' })
    );
    expect(result.current).toHaveLength(2);
  });

  it('filters by amountMin', () => {
    const { result } = renderHook(() =>
      useInvoiceFiltering(sampleInvoices, { amountMin: '10000' })
    );
    expect(result.current).toHaveLength(1);
    expect(result.current[0].total_amount).toBe('15000.00');
  });

  it('filters by amountMax', () => {
    const { result } = renderHook(() =>
      useInvoiceFiltering(sampleInvoices, { amountMax: '8000' })
    );
    expect(result.current).toHaveLength(1);
    expect(result.current[0].total_amount).toBe('5000.00');
  });

  it('filters by dateRange "month" — excludes 40-day-old invoice', () => {
    const { result } = renderHook(() =>
      useInvoiceFiltering(sampleInvoices, { dateRange: 'month' })
    );
    // Only INV-001 (created today) should pass
    expect(result.current).toHaveLength(1);
    expect(result.current[0].invoice_number).toBe('INV-001');
  });

  it('returns empty array for non-matching search', () => {
    const { result } = renderHook(() =>
      useInvoiceFiltering(sampleInvoices, { search: 'xyznonexistent' })
    );
    expect(result.current).toHaveLength(0);
  });

  it('handles empty invoices array', () => {
    const { result } = renderHook(() => useInvoiceFiltering([], {}));
    expect(result.current).toHaveLength(0);
  });
});
