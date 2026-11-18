import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { fetchSubjectPathways } from '@/lib/api/institution';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }), Link: ({ children, to, ...p }: any) => <a href={to} {...p}>{children}</a> };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' })
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const pathwayState = { error: null as Error | null };
type SubjectPathwayRows = Awaited<ReturnType<typeof fetchSubjectPathways>>;
const mockUseSubjectPathways = vi.fn(() => ({ data: undefined as SubjectPathwayRows | undefined, isLoading: false, error: pathwayState.error, refetch: vi.fn() }));
vi.mock('@/hooks/jss/useSubjectPathways', () => ({
  useSubjectPathways: () => mockUseSubjectPathways(),
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="read-error">read-error</div> }));

// Render the REAL page (previously stubbed to hide a `Map` undefined-icon crash)
import SubjectStreaming from '@/pages/jss/SubjectStreaming';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SubjectStreaming', () => {
  it('INV-TRUTH-001: distinguishes a pathways outage from zero configured pathways', () => {
    pathwayState.error = new Error('offline');
    wrap(<SubjectStreaming />);
    expect(screen.getByTestId('read-error')).toBeTruthy();
    expect(screen.queryByText('Configured Pathways')).toBeNull();
    pathwayState.error = null;
  });

  it('renders without crashing', () => {
    const { container } = wrap(<SubjectStreaming />);
    expect(container).toBeTruthy();
  });

  it('renders Subject Pathways heading', () => {
    wrap(<SubjectStreaming />);
    expect(screen.getByText('Subject Pathways')).toBeTruthy();
  });

  it('renders CBC Pathways Overview card', () => {
    wrap(<SubjectStreaming />);
    expect(screen.getByText('CBC Pathways Overview')).toBeTruthy();
  });

  it('renders all four CBC reference pathway names', () => {
    wrap(<SubjectStreaming />);
    expect(screen.getAllByText('STEM').length).toBeGreaterThan(0);
    expect(screen.getByText('Arts & Sports Science')).toBeTruthy();
    expect(screen.getByText('Social Sciences')).toBeTruthy();
    expect(screen.getByText('Applied Sciences')).toBeTruthy();
  });

  it('renders honest stat labels (no fabricated enrollment counts)', () => {
    wrap(<SubjectStreaming />);
    expect(screen.getByText('Configured Pathways')).toBeTruthy();
    expect(screen.getByText('Curriculum Pathways')).toBeTruthy();
    // The previously fabricated per-tenant metrics must be gone.
    expect(screen.queryByText('STEM Students')).toBeNull();
    expect(screen.queryByText('Pending Selection')).toBeNull();
    expect(screen.queryByText('85')).toBeNull();
    expect(screen.queryByText('62')).toBeNull();
    expect(screen.queryByText('23')).toBeNull();
  });

  it('renders Pathway Selection Process section', () => {
    wrap(<SubjectStreaming />);
    expect(screen.getByText('Pathway Selection Process')).toBeTruthy();
  });

  it('shows an empty state instead of fabricated student records when no pathways are configured', () => {
    mockUseSubjectPathways.mockReturnValueOnce({ data: [], isLoading: false, error: null, refetch: vi.fn() });
    wrap(<SubjectStreaming />);
    expect(screen.getByText("Your School's Pathways")).toBeTruthy();
    expect(screen.getByText('No pathways configured yet')).toBeTruthy();
    // None of the invented student names may appear.
    expect(screen.queryByText('John Mwangi')).toBeNull();
    expect(screen.queryByText('Grace Wanjiku')).toBeNull();
    expect(screen.queryByText('Faith Njeri')).toBeNull();
  });

  it('renders real configured pathways from the backend when present', () => {
    mockUseSubjectPathways.mockReturnValueOnce({
      data: [
        { id: 'p1', tenant_id: 't1', name: 'My STEM Track', code: 'STEM', description: 'desc', is_active: true, created_at: '2026-01-01' },
      ],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    wrap(<SubjectStreaming />);
    expect(screen.getByText('My STEM Track')).toBeTruthy();
  });

  it('renders Career Exploration link button', () => {
    wrap(<SubjectStreaming />);
    // 'Career Exploration' is both the link button and a selection-process step title
    const link = screen
      .getAllByText('Career Exploration')
      .find((el) => el.closest('a')?.getAttribute('href') === '/jss/career-exploration');
    expect(link).toBeTruthy();
  });
});
