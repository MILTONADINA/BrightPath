vi.mock('@/lib/release/clientRowExport', () => ({ CLIENT_ROW_EXPORT_ADMITTED: true }));
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { StoresReportsPanel } from '@/pages/support/stores/StoresReportsPanel';

const valuation = vi.hoisted(() => vi.fn());
const reorder = vi.hoisted(() => vi.fn());
vi.mock('@/pages/support/stores/storesReports', () => ({
  exportStockValuationReport: valuation,
  exportReorderReport: reorder,
}));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({
    availability: 'ready',
    currency: { code: 'USD' },
  }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn() } }));
vi.mock('@/components/ui/tabs', () => ({
  TabsContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardDescription: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardTitle: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, sx: _sx, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { sx?: unknown }) => (
    <button {...props}>{children}</button>
  ),
}));

describe('StoresReportsPanel', () => {
  it('keeps inventory reports disabled until completeness is proven', () => {
    render(<StoresReportsPanel inventory={undefined} isLoading error={null} />);
    expect(screen.getByRole('button', { name: /stock valuation/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /reorder report/i })).toBeDisabled();
  });

  it('exports every provided complete row while the capped movement export stays unavailable', () => {
    const inventory = Array.from({ length: 101 }, (_, index) => ({
      id: `i${index + 1}`, tenant_id: 't1', name: `Item ${index + 1}`,
      current_quantity: '1.00', min_stock_level: null, max_stock_level: null,
      unit_cost: '2.00', is_active: true, created_at: '', updated_at: '',
    }));
    render(<StoresReportsPanel inventory={inventory} isLoading={false} error={null} />);
    fireEvent.click(screen.getByRole('button', { name: /stock valuation/i }));
    fireEvent.click(screen.getByRole('button', { name: /reorder report/i }));
    expect(valuation).toHaveBeenCalledWith(inventory, 'USD');
    expect(reorder).toHaveBeenCalledWith(inventory);
    expect(screen.getByRole('button', { name: /movement report/i })).toBeDisabled();
  });
});
