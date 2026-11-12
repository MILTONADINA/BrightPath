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

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/calendar', () => ({
  Calendar: ({ children, ...props }: any) => <div data-testid="calendar" {...props}>{children}</div>
}));

vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children, ...props }: any) => <div data-testid="popover" {...props}>{children}</div>,
  PopoverContent: ({ children, ...props }: any) => <div data-testid="popovercontent" {...props}>{children}</div>,
  PopoverTrigger: ({ children, ...props }: any) => <div data-testid="popovertrigger" {...props}>{children}</div>
}));

import { DateField } from '@/components/forms/DateField';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('DateField', () => {
  it('renders DateField without crashing', () => {
    const { container } = wrap(<DateField label="Label" />);
    expect(container).toBeTruthy();
  });
});
