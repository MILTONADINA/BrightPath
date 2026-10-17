/**
 * F0436 — the release screen must never present a failed/partial load as a
 * legitimately empty term, and its totals must cover every assessment the
 * service returns (no client-side re-truncation).
 *
 * `computeReleaseStats` is deliberately NOT mocked here: the counts under test
 * are the real ones.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, isLoading: false }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' } }),
}));
vi.mock('@/lib/date/tenant-day', () => ({ tenantToday: () => '2026-02-01' }));

const getTermAssessmentsForRelease = vi.fn();

vi.mock('@/lib/api/principal-portal', () => ({
  principalPortalService: {
    getCurrentTerm: vi.fn(() => Promise.resolve({ id: 'term-1', name: 'F0436 Term', start_date: '2026-01-01', end_date: '2026-04-01' })),
    getTermAssessmentsForRelease: (...args: unknown[]) => getTermAssessmentsForRelease(...args),
    getGradeStats: vi.fn(() => Promise.resolve([])),
    getTotalActiveStudents: vi.fn(() => Promise.resolve(0)),
    publishAssessments: vi.fn(() => Promise.resolve()),
  },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('date-fns', () => ({ format: vi.fn(() => 'Jan 1, 2026') }));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title, description }: any) => <div data-testid="page-header"><h1>{title}</h1><p>{description}</p></div>
}));
vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <div data-testid="loading-spinner">Loading...</div>
}));
vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));
vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));
vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ ...props }: any) => <input type="checkbox" readOnly data-testid="checkbox" {...props} />
}));
vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertTitle: ({ children, ...props }: any) => <div data-testid="alerttitle" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>,
}));
vi.mock('@/components/ui/progress', () => ({
  Progress: ({ ...props }: any) => <div data-testid="progress" {...props} />
}));

import GradeRelease from '@/pages/principal/GradeRelease';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

/** Distinctly tagged so a value from a wrong source cannot pass by luck. */
function term(publishedCount: number, unpublishedCount: number) {
  const rows = [] as Array<Record<string, unknown>>;
  for (let i = 0; i < publishedCount; i += 1) {
    rows.push({ id: `pub-${i}`, name: `F0436 Published ${i}`, type: 'exam', max_marks: 100, due_date: null, is_published: true, created_at: '2026-01-01T00:00:00.000Z' });
  }
  for (let i = 0; i < unpublishedCount; i += 1) {
    rows.push({ id: `unp-${i}`, name: `F0436 Pending ${i}`, type: 'exam', max_marks: 100, due_date: null, is_published: false, created_at: '2026-01-01T00:00:00.000Z' });
  }
  return rows;
}

describe('GradeRelease completeness + failure state (F0436)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ---- REGRESSION ----
  it('shows a distinct load-failure state instead of the empty-term message', async () => {
    getTermAssessmentsForRelease.mockRejectedValue(new Error('Paginated response omitted authoritative page metadata'));

    wrap(<GradeRelease />);

    await waitFor(() => {
      expect(screen.getByText(/Failed to load grade release data/i)).toBeInTheDocument();
    });
    // The empty-term message would tell a principal there is nothing to release.
    expect(screen.queryByText(/No assessments found/i)).toBeNull();
    expect(screen.queryByText(/Select All Unreleased/i)).toBeNull();
  });

  // ---- PRESERVATION ----
  it('renders the genuinely-empty term state when the term truly has no assessments', async () => {
    getTermAssessmentsForRelease.mockResolvedValue([]);

    wrap(<GradeRelease />);

    await waitFor(() => {
      expect(screen.getByText(/No assessments found/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/Failed to load grade release data/i)).toBeNull();
  });

  // ---- PRESERVATION ----
  it('counts every assessment the service returns, well past the old 100-row cap', async () => {
    const rows = term(100, 50);
    expect(rows.length).toBe(150);
    getTermAssessmentsForRelease.mockResolvedValue(rows);

    wrap(<GradeRelease />);

    await waitFor(() => {
      expect(screen.getByText('100/150 Released')).toBeInTheDocument();
    });
    expect(screen.getByText('Select All Unreleased (50)')).toBeInTheDocument();
    // The 150th row is one the capped endpoint used to drop entirely.
    expect(screen.getByText('F0436 Pending 49')).toBeInTheDocument();
  });
});
