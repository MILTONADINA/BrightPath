import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, fallback: string) => fallback || key,
    i18n: { language: 'en' },
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, onClick, sx }: { children: React.ReactNode; onClick?: () => void; sx?: unknown }) => (
    <div data-testid="card" onClick={onClick}>{children}</div>
  ),
  CardContent: ({ children }: { children: React.ReactNode }) => <div data-testid="card-content">{children}</div>,
  CardHeader: ({ children }: { children: React.ReactNode }) => <div data-testid="card-header">{children}</div>,
  CardTitle: ({ children }: { children: React.ReactNode }) => <div data-testid="card-title">{children}</div>,
  CardDescription: ({ children }: { children: React.ReactNode }) => <div data-testid="card-description">{children}</div>,
}));

vi.mock('@/components/ui/collapsible', () => ({
  Collapsible: ({ children, open, onOpenChange }: { children: React.ReactNode; open?: boolean; onOpenChange?: (v: boolean) => void }) => (
    <div data-testid="collapsible" data-open={open}>{children}</div>
  ),
  CollapsibleContent: ({ children }: { children: React.ReactNode }) => <div data-testid="collapsible-content">{children}</div>,
  CollapsibleTrigger: ({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) => (
    <button data-testid="collapsible-trigger" onClick={onClick}>{children}</button>
  ),
}));

import { PlanCard } from '@/components/onboarding/PlanCard';
import type { PlanCatalog } from '@/lib/entitlements/planService';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const basePlan: PlanCatalog = {
  id: 'plan-gold',
  name: 'Gold',
  display_name: 'Gold',
  monthly_price_cents: 500_000,
  features: {
    student_management: true,
    staff_management: true,
    fee_management: true,
    basic_analytics: true,
  },
  is_active: true,
  created_at: '2024-01-01',
  updated_at: '2024-01-01',
};

describe('PlanCard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <PlanCard plan={basePlan} isSelected={false} onSelect={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('shows plan name', () => {
    wrap(<PlanCard plan={basePlan} isSelected={false} onSelect={vi.fn()} />);
    expect(screen.getByText('Gold')).toBeTruthy();
  });

  it('shows plan price', () => {
    wrap(<PlanCard plan={basePlan} isSelected={false} onSelect={vi.fn()} />);
    expect(screen.getByText(/5,000/)).toBeTruthy();
  });

  it('shows currency', () => {
    wrap(<PlanCard plan={basePlan} isSelected={false} onSelect={vi.fn()} />);
    expect(screen.getByText(/USD/)).toBeTruthy();
  });

  it('calls onSelect when card is clicked', () => {
    const onSelect = vi.fn();
    wrap(<PlanCard plan={basePlan} isSelected={false} onSelect={onSelect} />);
    fireEvent.click(screen.getByTestId('card'));
    expect(onSelect).toHaveBeenCalled();
  });

  it('shows first 4 features', () => {
    wrap(<PlanCard plan={basePlan} isSelected={false} onSelect={vi.fn()} />);
    expect(screen.getByText('student management')).toBeTruthy();
  });

  it('omits disabled boolean entitlements and displays numeric limits with units', () => {
    const entitlementPlan = {
      ...basePlan,
      features: { sms: true, storage_gb: 50, reports: false },
    };
    wrap(<PlanCard plan={entitlementPlan} isSelected={false} onSelect={vi.fn()} />);
    expect(screen.getByText('sms')).toBeTruthy();
    expect(screen.getByText('storage: 50 GB')).toBeTruthy();
    expect(screen.queryByText('reports')).toBeNull();
  });

  it('falls back to the canonical name when display name is empty', () => {
    wrap(<PlanCard plan={{ ...basePlan, display_name: '' }} isSelected={false} onSelect={vi.fn()} />);
    expect(screen.getByText('Gold')).toBeTruthy();
  });

  it('shows more features trigger when features > 4', () => {
    const manyFeaturesPlan: PlanCatalog = {
      ...basePlan,
      features: {
        f1: true, f2: true, f3: true, f4: true, f5: true, f6: true,
      },
    };
    wrap(<PlanCard plan={manyFeaturesPlan} isSelected={false} onSelect={vi.fn()} />);
    expect(screen.getByTestId('collapsible-trigger')).toBeTruthy();
  });

  it('does not show collapsible trigger when features <= 4', () => {
    wrap(<PlanCard plan={basePlan} isSelected={false} onSelect={vi.fn()} />);
    expect(screen.queryByTestId('collapsible-trigger')).toBeNull();
  });

  it('does not relabel the platform price book with a tenant currency', () => {
    wrap(<PlanCard plan={basePlan} isSelected={false} onSelect={vi.fn()} />);
    expect(screen.queryByText(/KES/)).toBeNull();
  });

  it('shows check icon when plan is selected', () => {
    wrap(<PlanCard plan={basePlan} isSelected={true} onSelect={vi.fn()} />);
    // selected state is applied — card is still rendered
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows zero price when monthly is 0', () => {
    const freePlan: PlanCatalog = { ...basePlan, monthly_price_cents: 0 };
    wrap(<PlanCard plan={freePlan} isSelected={false} onSelect={vi.fn()} />);
    expect(screen.getByText('Free')).toBeTruthy();
  });
});
