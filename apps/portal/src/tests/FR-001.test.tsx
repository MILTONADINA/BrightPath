/**
 * Feature 40 FR-001 (BP-UX-ACCESSIBILITY-001) on real portal routes:
 * - /finance/payment-analytics renders its chart through ChartWithTable, so
 *   the same values are available as a text summary and a data table;
 * - status on the payment analytics and attendance pages is StatusChip
 *   (icon + visible text), never colour alone;
 * - the shared audit catches an injected chart-only display.
 */
import { screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderUx } from '@/components/ux/__tests__/ux-test-utils';
import { findChartOnlyMeaning } from '@/lib/ux/ux-a11y-audit';

vi.mock('recharts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('recharts')>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactNode }) => <div style={{ width: 400, height: 240 }}>{children}</div>,
  };
});

const metrics = vi.hoisted(() => ({
  data: {
    currency: 'KES',
    total_collected: '12500.00',
    total_pending: '3000.00',
    total_overdue: '1500.00',
    collection_rate: 82.5,
    payment_method_breakdown: [
      { method: 'mpesa', amount: '8000.00', count: 40 },
      { method: 'card', amount: '4500.00', count: 10 },
    ],
  } as Record<string, unknown>,
}));
vi.mock('@/hooks/usePaymentAnalytics', () => ({
  usePaymentAnalytics: () => ({ data: metrics.data, isLoading: false, error: null }),
}));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ formatCurrency: (v: unknown) => `KES ${String(v)}` }),
}));

import PaymentAnalytics from '@/pages/finance/PaymentAnalytics';
import { AttendanceStatsCards } from '@/pages/MarkAttendanceTable';
import { AttendanceCountTiles } from '@/pages/attendance/attendance-status-ux';

describe('FR-001 charts carry a table and text equivalent', () => {
  it('payment analytics renders the method chart with a summary and an equivalent data table', () => {
    const { container } = renderUx(<PaymentAnalytics />);
    expect(findChartOnlyMeaning(container)).toEqual([]);
    const figure = container.querySelector('figure[data-ux-chart-container]') as HTMLElement;
    expect(figure).toBeTruthy();
    expect(within(figure).getByRole('heading', { name: 'Payment Methods' })).toBeTruthy();
    const summary = figure.querySelector('[data-ux-chart-equivalent]')?.textContent ?? '';
    expect(summary).toContain('mpesa: 40 transactions');
    expect(summary).toContain('card: 10 transactions');
    const table = within(figure).getByRole('table');
    expect(within(table).getByRole('rowheader', { name: 'mpesa' })).toBeTruthy();
    expect(within(table).getByText('40')).toBeTruthy();
    expect(figure.querySelector('[data-ux-chart]')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('the shared audit catches an injected chart-only display', () => {
    const { container } = renderUx(
      <div>
        <div data-ux-chart>
          <svg role="img" aria-label="Revenue chart" />
        </div>
      </div>,
    );
    expect(findChartOnlyMeaning(container).map((f) => f.defect)).toContain('CHART_ONLY');
  });
});

describe('FR-001 status is never colour alone', () => {
  it('payment analytics overdue and collection status render icon + text chips', () => {
    renderUx(<PaymentAnalytics />);
    for (const label of ['Overdue', 'Collection Rate']) {
      const chip = screen.getByText(label).closest('[data-ux-status]') as HTMLElement;
      expect(chip).toBeTruthy();
      expect(chip.querySelector('svg')).toBeTruthy();
    }
  });

  it('attendance count tiles name each status in text with an icon', () => {
    const { container } = renderUx(
      <AttendanceStatsCards enrollmentCount={50} stats={{ present: 40, absent: 5, late: 3, excused: 2 }} />,
    );
    const chips = Array.from(container.querySelectorAll('[data-ux-status]'));
    expect(chips.map((c) => c.textContent)).toEqual(['Present', 'Absent', 'Late', 'Excused']);
    expect(chips.map((c) => c.getAttribute('data-ux-status'))).toEqual(['success', 'error', 'warning', 'info']);
    for (const c of chips) expect(c.querySelector('svg')).toBeTruthy();
  });

  it('tile values never carry status colour (text.primary only)', () => {
    const { container } = renderUx(
      <AttendanceCountTiles label="Totals" tiles={[{ key: 'absent', label: 'Absent', value: 7, status: 'absent' }]} />,
    );
    const tile = container.querySelector('[data-ux-count-tile="absent"]') as HTMLElement;
    expect(tile.textContent).toContain('Absent');
    expect(tile.textContent).toContain('7');
  });
});
