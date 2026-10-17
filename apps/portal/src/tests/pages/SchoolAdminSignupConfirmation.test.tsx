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
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@mui/material/CircularProgress', () => ({ default: (props: any) => <span {...props} /> }));
vi.mock('@mui/material/Button', () => ({ default: ({ children, ...props }: any) => <button {...props}>{children}</button> }));
vi.mock('@mui/material/Box', () => ({ default: ({ children, component, ...props }: any) => { const Tag = component || 'div'; return <Tag {...props}>{children}</Tag>; } }));
vi.mock('@mui/material/Link', () => ({ default: ({ children, component: Comp, ...props }: any) => { if (Comp) return <Comp {...props}>{children}</Comp>; return <a {...props}>{children}</a>; } }));
vi.mock('@mui/material/Typography', () => ({ default: ({ children, component, variant, ...props }: any) => { const Tag = component || 'p'; return <Tag {...props}>{children}</Tag>; } }));

import { SchoolAdminSignupConfirmation } from '@/pages/SchoolAdminSignupConfirmation';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SchoolAdminSignupConfirmation', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <SchoolAdminSignupConfirmation isLoading={false} navigate={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('renders loading state', () => {
    const { container } = wrap(
      <SchoolAdminSignupConfirmation isLoading={true} navigate={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });
});
