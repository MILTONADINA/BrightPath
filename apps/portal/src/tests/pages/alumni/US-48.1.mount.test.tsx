// FR-001 / US-48.1 mounting: the graduation outcome panel renders on the
// routed staff page /alumni (AlumniManager, routes/shared.routes.tsx) only when
// 'alumni.invite' is held, and is absent by default (deny-by-default). It keeps
// its truthful "not available" state: no zero count, no eligibility list.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ORG_ID, setOnline } from './alumni-oec-test-helpers';

const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: (...args: unknown[]) => post(...args) } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentOrganizationId: () => ORG_ID, getCurrentTenantId: () => 't1' }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const ok = (data: unknown) => ({ data, isLoading: false, error: null, refetch: vi.fn() });
vi.mock('@/hooks/useAlumni', () => ({
  useAlumni: () => ok([]),
  useAlumniEvents: () => ok([]),
  useAlumniStats: () => ok(null),
}));

let held: ReadonlySet<string> = new Set();
vi.mock('@/pages/alumni/capabilities', () => ({ useAlumniOnboardingCapabilities: () => held }));

import AlumniManager from '@/pages/alumni/AlumniManager';

function renderRoutedPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/alumni']}>
        <AlumniManager />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('FR-001 / US-48.1 graduation outcome panel is mounted on /alumni', () => {
  beforeEach(() => {
    post.mockReset();
    held = new Set();
    setOnline(true);
  });

  it('renders the panel on the routed page when alumni.invite is held', () => {
    held = new Set(['alumni.invite']);
    renderRoutedPage();
    expect(screen.getByRole('heading', { name: 'Graduation outcome' })).toBeInTheDocument();
    expect(screen.getByText('Eligible (private)')).toBeInTheDocument();
    expect(screen.getByText(/not available in this release/i)).toBeInTheDocument();
    expect(screen.getByText(/No eligibility record is selected/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /issue invitation/i })).not.toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('is absent by default (no capability resolved)', () => {
    renderRoutedPage();
    expect(screen.getByText('Total Alumni')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Graduation outcome' })).not.toBeInTheDocument();
    expect(screen.queryByText('Eligible (private)')).not.toBeInTheDocument();
  });

  it('is absent when only an unrelated capability is held', () => {
    held = new Set(['finance.fund.allocate']);
    renderRoutedPage();
    expect(screen.queryByRole('heading', { name: 'Graduation outcome' })).not.toBeInTheDocument();
  });
});
