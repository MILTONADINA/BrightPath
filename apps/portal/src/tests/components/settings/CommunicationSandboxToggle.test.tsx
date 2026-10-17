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

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/lib/api/communication', () => ({
  fetchSandboxSettings: vi.fn(),
  updateSandboxMode: vi.fn()
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ children, disabled, ...props }: any) => (
    <div data-testid="switch" aria-disabled={disabled ? 'true' : 'false'} {...props}>{children}</div>
  )
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ConfirmDialog', () => ({
  ConfirmDialog: ({ children, ...props }: any) => <div data-testid="confirmdialog" {...props}>{children}</div>
}));

import { CommunicationSandboxToggle } from '@/components/settings/CommunicationSandboxToggle';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CommunicationSandboxToggle', () => {
  it('renders CommunicationSandboxToggle without crashing', () => {
    const { container } = wrap(<CommunicationSandboxToggle />);
    expect(container).toBeTruthy();
  });

  it('does not offer a sandbox control when delivery enforcement is unavailable', () => {
    const { container } = wrap(<CommunicationSandboxToggle />);

    expect(container.textContent).toContain('Sandbox mode is unavailable');
    expect(container.querySelector('[data-testid="switch"]')).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });
});
