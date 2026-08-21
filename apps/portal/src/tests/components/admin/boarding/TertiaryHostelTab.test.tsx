import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('lucide-react', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && /^[A-Z]/.test(key)) {
      mocked[key] = (props: any) => <svg data-testid={'icon-' + key.toLowerCase()} {...props} />;
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});

vi.mock('@/hooks/useBoarding', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && key.startsWith('use')) {
      mocked[key] = () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn(), isSuccess: true, isError: false, status: 'success', total: 0, count: 0, items: [], results: [], records: [], page: 1, pages: 1, hasNextPage: false });
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import { TertiaryHostelTab } from '@/components/admin/boarding/TertiaryHostelTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('TertiaryHostelTab', () => {
  it('renders TertiaryHostelTab without crashing', () => {
    const { container } = wrap(<TertiaryHostelTab />);
    expect(container).toBeTruthy();
  });

  // R75 #5: no create-hostel / generate-bills mutation exists, so the actions
  // must be honestly disabled with a "coming soon" affordance, not dead no-ops.
  it('Add Hostel button is disabled with a coming-soon affordance', () => {
    const { getByLabelText } = wrap(<TertiaryHostelTab />);
    const btn = getByLabelText('Add Hostel (coming soon)');
    expect(btn).toHaveAttribute('disabled');
    expect(btn).toHaveAttribute('title', 'Hostel creation coming soon');
  });

  it('Generate Bills button is disabled with a coming-soon affordance', () => {
    const { getByLabelText } = wrap(<TertiaryHostelTab />);
    const btn = getByLabelText('Generate Bills (coming soon)');
    expect(btn).toHaveAttribute('disabled');
    expect(btn).toHaveAttribute('title', 'Mess bill generation coming soon');
  });
});
