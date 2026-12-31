import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));
vi.mock('@/components/DashboardLayout', () => ({ DashboardLayout: ({ children }: { children: ReactNode }) => <main>{children}</main> }));
import CurrentTransitionPage from './CurrentTransitionPage';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';

const member = { id: 'staff-1', staff_number: 'S-1', full_name: 'Person One' };
const listPage = { pagination: 'LIVE_KEYSET', items: [member], next_cursor: null };

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  render(<QueryClientProvider client={client}><CurrentTransitionPage /></QueryClientProvider>);
}

const pick = async () =>
  userEvent.setup().click(await screen.findByRole('button', { name: /Person One/ }));

describe('AC-J082-3 current employment transition screen', () => {
  beforeEach(() => {
    api.get.mockReset();
  });

  it('picks a listed staff member and shows the current transition, with no typed id', async () => {
    api.get.mockImplementation(async (path: string) =>
      path === '/employment-exit/staff'
        ? { data: listPage }
        : { data: { current: { id: 't1', transition_type: 'retirement', effective_date: '2022-06-30' } } });
    mount();
    await pick();
    expect(await screen.findByText(/retirement, effective 2022-06-30/)).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/staff/staff-1/employment-transitions/current');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('says there is none only when the server answers null', async () => {
    api.get.mockImplementation(async (path: string) =>
      path === '/employment-exit/staff' ? { data: listPage } : { data: { current: null } });
    mount();
    await pick();
    expect(await screen.findByText('No current transition recorded.')).toBeInTheDocument();
  });

  it('shows a failed list read as failed, never as no staff', async () => {
    api.get.mockRejectedValue(new Error('down'));
    mount();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByText(/No staff/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('shows a failed transition read as failed, never as none', async () => {
    api.get.mockImplementation(async (path: string) => {
      if (path === '/employment-exit/staff') return { data: listPage };
      throw new Error('down');
    });
    mount();
    await pick();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByText('No current transition recorded.')).not.toBeInTheDocument();
  });

  it('is in the menu for a holder of the grant and for nobody without it', () => {
    const offered = (ids: string[]) =>
      filterNavigation(
        buildNavigationItems(() => true, 'development'),
        { status: 'ready', admitted: new Set(ids), fetchedAtMs: Date.now() },
        { mode: 'development' },
      ).items.map((item) => item.href);
    expect(offered(['employment.exit.read'])).toContain('/employment/current-transition');
    expect(offered(['BP-GRANT-REVOKE-001'])).not.toContain('/employment/current-transition');
  });
});
