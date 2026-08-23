import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const competencyState = vi.hoisted(() => ({
  data: [] as any[], error: null as unknown, refetch: vi.fn(),
}));
vi.mock('@/hooks/queries/useTertiaryTVET', () => ({
  useCompetencyUnits: () => ({ ...competencyState, isLoading: false })
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: { retry?: () => void }) => (
    <button data-testid="error-state" data-retryable={typeof retry === 'function'}>error-state</button>
  ),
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
    competencyState.data = [];
    competencyState.error = null;
  });

  it('renders without crashing', () => {
    const { container } = wrap(<CompetencySummaryPage />);
    expect(container).toBeTruthy();
  });

  it('splits units into core/elective buckets and sums total hours from the real catalogue fields', () => {
    // Rows match the real GET /tvet/competency-units shape (competency_units table):
    // unit_code, unit_title, level, is_core, total_hours. No assessment/completion state.
    competencyState.data = [
      { id: '1', unit_code: 'A1', unit_title: 'Unit A', level: 4, is_core: true, total_hours: 40 },
      { id: '2', unit_code: 'A2', unit_title: 'Unit B', level: 4, is_core: true, total_hours: 30 },
      { id: '3', unit_code: 'A3', unit_title: 'Unit C', level: 5, is_core: false, total_hours: 20 },
      { id: '4', unit_code: 'A4', unit_title: 'Unit D', level: 5, is_core: false, total_hours: 10 },
    ];
    const { container } = wrap(<CompetencySummaryPage />);
    // Enter a program id so the stat cards render.
    fireEvent.change(container.querySelector('[data-testid="input"]')!, { target: { value: 'prog-1' } });

    // 2 core (is_core true), 2 elective, hours summed 40+30+20+10 = 100.
    expect(statValue(container, 'Total Units')).toBe('4');
    expect(statValue(container, 'Core Units')).toBe('2');
    expect(statValue(container, 'Electives')).toBe('2');
    expect(statValue(container, 'Total Hours')).toBe('100');

    // The catalogue carries no completion data, so the fabricated completion
    // stat card and progress overview must be gone.
    const cardTitles = Array.from(container.querySelectorAll('[data-testid="cardtitle"]'))
      .map((c) => c.textContent);
    expect(cardTitles).not.toContain('Completion');
    expect(cardTitles).not.toContain('Progress Overview');
    expect(container.querySelector('[data-testid="progress"]')).toBeNull();

    // Each unit row renders its real fields: title, level · hours, and core/elective label.
    expect(container.textContent).toContain('Unit A');
    expect(container.textContent).toContain('Level 4');
    expect(container.textContent).toContain('40 hrs');
    const badgeTexts = Array.from(container.querySelectorAll('[data-testid="badge"]'))
      .map((b) => b.textContent);
    expect(badgeTexts).toContain('Core');
    expect(badgeTexts).toContain('Elective');
  });

  it('renders a retryable error instead of zero competency facts when the read fails', () => {
    competencyState.error = new Error('competencies unavailable');
    const { getByTestId, queryByText } = wrap(<CompetencySummaryPage />);
    fireEvent.change(getByTestId('input'), { target: { value: 'prog-1' } });
    expect(getByTestId('error-state')).toHaveAttribute('data-retryable', 'true');
    expect(queryByText('Total Units')).toBeNull();
    expect(queryByText('No competencies found')).toBeNull();
  });
});
