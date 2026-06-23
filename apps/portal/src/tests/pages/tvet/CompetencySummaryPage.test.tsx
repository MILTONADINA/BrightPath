import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const competencyData: { current: any[] } = { current: [] };
vi.mock('@/hooks/queries/useTertiaryTVET', () => ({
  useCompetencyUnits: () => ({ data: competencyData.current, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/components/shared/EmptyState', () => ({
  EmptyState: ({ children, ...props }: any) => <div data-testid="emptystate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

import CompetencySummaryPage from '@/pages/tvet/CompetencySummaryPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

// Helper: read the numeric value shown inside the stat card whose title matches.
const statValue = (container: HTMLElement, title: string): string => {
  const cards = Array.from(container.querySelectorAll('[data-testid="card"]'));
  const card = cards.find((c) => c.textContent?.includes(title));
  if (!card) throw new Error(`stat card "${title}" not found`);
  const content = card.querySelector('[data-testid="cardcontent"]');
  return content?.textContent?.trim() ?? '';
};

describe('CompetencySummaryPage', () => {
  beforeEach(() => {
    competencyData.current = [];
  });

  it('renders without crashing', () => {
    const { container } = wrap(<CompetencySummaryPage />);
    expect(container).toBeTruthy();
  });

  it('counts completed and pending as mutually exclusive buckets that sum to total', () => {
    competencyData.current = [
      { id: '1', unit_code: 'A1', unit_name: 'Unit A', status: 'completed' },
      { id: '2', unit_code: 'A2', unit_name: 'Unit B', status: 'competent' },
      { id: '3', unit_code: 'A3', unit_name: 'Unit C', status: 'pending' },
      { id: '4', unit_code: 'A4', unit_name: 'Unit D', status: 'in-progress' },
    ];
    const { container } = wrap(<CompetencySummaryPage />);
    // Enter a program id so the stat cards render.
    fireEvent.change(container.querySelector('[data-testid="input"]')!, { target: { value: 'prog-1' } });

    // 2 completed (completed + competent), 2 pending (pending + in-progress), 0 overlap.
    expect(statValue(container, 'Total Units')).toBe('4');
    expect(statValue(container, 'Completed')).toBe('2');
    expect(statValue(container, 'Pending')).toBe('2');
    // The previous bug double-counted 'competent' into pending (would have been 3).
    expect(statValue(container, 'Completion')).toBe('50%');
  });
});
