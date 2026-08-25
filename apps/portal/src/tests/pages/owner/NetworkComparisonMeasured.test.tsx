/**
 * INV-TRUTH-002 — the School Performance Comparison table must not print a
 * metric nobody measured. Revenue, collection rate, attendance and GPA arrive
 * as null from the API layer (the endpoint fabricates literal zeros); the row
 * must say "Not measured" for each, and must never show a zero figure or a
 * threshold badge implying the school was compared against a target.
 */

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('date-fns', async () => {
  const actual = await vi.importActual('date-fns');
  return { ...actual, format: () => 'Jan 1' };
});

vi.mock('@/lib/utils', () => ({
  formatCurrency: (value: unknown, currency: string) =>
    `${currency} ${String(value)
      .replace(/\.00$/, '')
      .replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`,
  cn: (...args: unknown[]) => args.filter(Boolean).join(' '),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  CardDescription: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  CardHeader: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  CardTitle: ({ children, ...p }: any) => <div {...p}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...p }: any) => <button onClick={onClick} {...p}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: any) => <span data-testid="badge" data-variant={variant}>{children}</span>,
}));

vi.mock('@/components/ui/tabs', () => ({
  TabsContent: ({ children, value, ...p }: any) => <div data-testid={`tab-content-${value}`} {...p}>{children}</div>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableCell: ({ children, ...p }: any) => <td {...p}>{children}</td>,
  TableHead: ({ children, ...p }: any) => <th {...p}>{children}</th>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
}));

vi.mock('@/components/ui/label', () => ({ Label: ({ children, ...p }: any) => <label {...p}>{children}</label> }));

vi.mock('@/components/common/RetryError', () => ({
  RetryError: ({ error }: any) => <div data-testid="retry-error">{String(error)}</div>,
}));

import { ComparisonTab } from '@/pages/owner/NetworkAnalyticsTabs';

/** What the API layer produces from the live endpoint for a healthy school. */
const unmeasuredRow = {
  school_id: 's1',
  school_name: 'Sunrise Academy',
  student_count: 412,
  staff_count: 37,
  total_revenue: null,
  currency: null,
  collection_rate: null,
  attendance_rate: null,
  avg_gpa: null,
  active_plan: 'Pro',
};

describe('ComparisonTab — unmeasured metrics', () => {
  it('says "Not measured" instead of reporting fabricated zeros', () => {
    render(<ComparisonTab isLoading={false} schoolComparison={[unmeasuredRow]} onExport={vi.fn()} />);

    // The genuinely counted columns still report.
    expect(screen.getByText('412')).toBeTruthy();
    expect(screen.getByText('37')).toBeTruthy();

    // Revenue, collection rate, attendance and GPA are not measurements.
    expect(screen.getAllByText('Not measured')).toHaveLength(4);
    expect(screen.queryByText('0%')).toBeNull();
    expect(screen.queryByText('0.00')).toBeNull();
    expect(screen.queryByText(/KES\s*0/)).toBeNull();
  });

  it('does not render a threshold badge for a metric that was never measured', () => {
    render(<ComparisonTab isLoading={false} schoolComparison={[unmeasuredRow]} onExport={vi.fn()} />);

    // Only the plan badge remains; no "secondary"/"default" rate badges that
    // would imply the school was scored against the 80% / 90% targets.
    const badges = screen.getAllByTestId('badge');
    expect(badges).toHaveLength(1);
    expect(badges[0].textContent).toBe('Pro');
  });

  it('still reports metrics the server actually measured', () => {
    render(
      <ComparisonTab
        isLoading={false}
        schoolComparison={[
          {
            ...unmeasuredRow,
            total_revenue: '1250000.00',
            currency: 'NGN',
            collection_rate: 88,
            attendance_rate: 94,
            avg_gpa: 3.4,
          },
        ]}
        onExport={vi.fn()}
      />
    );

    expect(screen.queryByText('Not measured')).toBeNull();
    expect(screen.getByText('NGN 1,250,000')).toBeTruthy();
    expect(screen.getByText('88%')).toBeTruthy();
    expect(screen.getByText('94%')).toBeTruthy();
    expect(screen.getByText('3.40')).toBeTruthy();
  });
});
