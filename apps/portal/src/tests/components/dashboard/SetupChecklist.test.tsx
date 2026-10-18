import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const navigateMock = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => navigateMock, useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

import { fireEvent } from '@testing-library/react';
import { SetupChecklist } from '@/components/dashboard/SetupChecklist';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SetupChecklist', () => {
  it('renders SetupChecklist without crashing', () => {
    const { container } = wrap(<SetupChecklist />);
    expect(container).toBeTruthy();
  });

  it('navigates only to real, non-404 portal routes', () => {
    navigateMock.mockClear();
    const { getByText } = wrap(<SetupChecklist />);
    // Routes that actually exist in apps/portal/src/routes — none of the
    // previously-broken /school-admin/* or /settings/* placeholders.
    const expected: Record<string, string> = {
      'Add your first class': '/admin/classes',
      'Configure academic year': '/admin/academic-years',
      'Set up integrations': '/admin/integrations',
    };
    for (const [label, href] of Object.entries(expected)) {
      navigateMock.mockClear();
      fireEvent.click(getByText(label));
      expect(navigateMock).toHaveBeenCalledWith(href);
    }
  });

  it('does not render the removed branding item (no /settings/branding route)', () => {
    const { queryByText } = wrap(<SetupChecklist />);
    expect(queryByText('Customize school branding')).toBeNull();
  });

  it('marks Guided Setup as an explicit wizard request', () => {
    navigateMock.mockClear();
    const { getByText } = wrap(<SetupChecklist />);

    fireEvent.click(getByText('Guided Setup'));

    expect(navigateMock).toHaveBeenCalledWith('/onboarding/school-admin?guided=true');
  });
});
