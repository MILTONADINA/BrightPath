/**
 * Feature 77 FR-025-AC-THESIS-SCREEN: the DVC dashboard with and without the
 * stored grant, over the real hooks and API modules; only the transport is
 * replaced. The menu entry follows the grant.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post: vi.fn(), patch: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentTenantId: () => 't1' }) }));
vi.mock('@/hooks/useTenantConfig', () => ({ useTenantConfig: () => ({ formatCurrency: String }) }));

import DVCDashboard from '@/pages/university/dvc/Dashboard';
import { routeAdmittedByGrant } from '@/components/navigation/capability-projection/grantRouting';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { addAcademicNavItems } from '@/hooks/useRoleNavigation/nav-academic';
import type { NavItem } from '@/hooks/useRoleNavigation/types';

const ROUTE = '/university/dvc/dashboard';
const refused = () => Promise.reject({ response: { status: 403 } });
const thesis = (id: string, title: string) => ({
  id, title, status: 'under_review', submission_date: '2026-01-02',
  students: { first_name: 'Ama', last_name: 'Otieno' },
});
const page = (items: object[], next_cursor: string | null = null) => ({ data: { items, next_cursor } });
const stats = { faculties: 3, departments: 4, researchProjects: 0, thesisSubmissions: 2, pendingResearch: 0, pendingTheses: 1 };

/** A grant holder with no DVC role: the role reads are refused to them. */
function holder(url: string, config?: { params?: { cursor?: string } }) {
  if (url === '/university/dvc/stats') return Promise.resolve({ data: stats });
  if (url === '/university/dvc/pending/thesis') return Promise.resolve(page([thesis('p1', 'Waiting thesis')]));
  if (url === '/university/dvc/thesis') {
    return Promise.resolve(config?.params?.cursor
      ? page([thesis('a2', 'Older thesis')])
      : page([thesis('a1', 'Newest thesis')], 'a1'));
  }
  return refused();
}

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter><DVCDashboard /></MemoryRouter>
    </QueryClientProvider>,
  );
}

const openTheses = async () =>
  userEvent.click(await screen.findByRole('tab', { name: /thesis/i }));

beforeEach(() => {
  get.mockReset();
});

describe('FR-025-AC-THESIS-SCREEN DVC dashboard', () => {
  it('shows a holder the pending queue and the list, page by page', async () => {
    get.mockImplementation(holder);
    show();
    await openTheses();
    expect(await screen.findByText('Waiting thesis')).toBeInTheDocument();
    expect(screen.getByText('Newest thesis')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /show more/i }));
    expect(await screen.findByText('Older thesis')).toBeInTheDocument();
    expect(screen.getByText(/permission to see the faculty overview|DVC Academic Dashboard/)).toBeInTheDocument();
  });

  it('keeps the other panels and says so without the grant', async () => {
    get.mockImplementation((url: string) => {
      if (url === '/university/dvc/faculties') return Promise.resolve({ data: [{ id: 'f', name: 'Science', code: 'SCI' }] });
      if (url === '/university/research') return Promise.resolve({ data: [] });
      return refused();
    });
    show();
    expect(await screen.findByText('Science')).toBeInTheDocument();
    expect(screen.getByText('You do not have permission to see the dashboard figures.')).toBeInTheDocument();
    await openTheses();
    expect(await screen.findByText(/has not granted you the thesis read/)).toBeInTheDocument();
    expect(screen.queryByText(/no thesis submissions found/i)).not.toBeInTheDocument();
  });

  it('shows a failed thesis read as failed, never as none', async () => {
    get.mockImplementation((url: string, config?: { params?: { cursor?: string } }) =>
      url.endsWith('/thesis') ? Promise.reject(new Error('down')) : holder(url, config));
    show();
    await openTheses();
    expect(await screen.findByText('Thesis Submissions unavailable')).toBeInTheDocument();
    expect(screen.queryByText(/no thesis submissions found/i)).not.toBeInTheDocument();
  });
});

describe('FR-025-AC-THESIS-SCREEN menu entry', () => {
  const projection = (admitted: string[]) =>
    ({ status: 'ready', admitted: new Set(admitted), fetchedAtMs: Date.now() }) as never;

  const menu = (admitted: string[]) => {
    const items: NavItem[] = [];
    addAcademicNavItems(
      (item) => void items.push(item),
      (path) => routeAdmittedByGrant(path, projection(admitted)),
    );
    return filterNavigation(items as never[], projection(admitted)).items.map((item: NavItem) => item.href);
  };

  it('is offered to a holder of the grant only', () => {
    expect(menu(['university.research.thesis.read'])).toContain(ROUTE);
    expect(menu([])).not.toContain(ROUTE);
  });
});
