import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/messaging/MessageOptInSettings', () => ({
  MessageOptInSettings: ({ children, ...props }: any) => <div data-testid="messageoptinsettings" {...props}>{children}</div>
}));

import MessagingPreferences from '@/pages/MessagingPreferences';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('MessagingPreferences', () => {
  it('shows the Notification Preferences heading above the opt-in settings panel', () => {
    wrap(<MessagingPreferences />);
    expect(screen.getByRole('heading', { level: 1, name: 'Notification Preferences' })).toBeInTheDocument();
    expect(screen.getByText('Control how you receive messages and notifications')).toBeInTheDocument();
    expect(screen.getByTestId('messageoptinsettings')).toBeInTheDocument();
  });
});
