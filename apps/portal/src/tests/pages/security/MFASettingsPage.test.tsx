import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const mfaFixture = vi.hoisted(() => ({
  settings: null as null | { enabled: boolean; verified: boolean; method: string },
  verifyMFA: vi.fn(),
}));

vi.mock('@/hooks/useMFASettings', () => ({
  useMFASettings: () => ({
    settings: mfaFixture.settings,
    isLoading: false,
    setupMFA: vi.fn(),
    enableMFA: vi.fn(),
    disableMFA: vi.fn(),
    verifyMFA: mfaFixture.verifyMFA,
  })
}));

vi.mock('@/hooks/useStepUpVerification', () => ({
  useStepUpVerification: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, sx: _sx, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

import MFASettingsPage from '@/pages/security/MFASettingsPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('MFASettingsPage', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<MFASettingsPage />);
    expect(container).toBeTruthy();
  });

  it('lets a user with an existing verified factor prove the current session', () => {
    mfaFixture.settings = { enabled: true, verified: true, method: 'totp' };
    const { getByLabelText, getByRole } = wrap(<MFASettingsPage />);

    fireEvent.change(getByLabelText('session-authenticator-code'), { target: { value: '123456' } });
    fireEvent.click(getByRole('button', { name: 'Verify current session' }));

    expect(mfaFixture.verifyMFA).toHaveBeenCalledTimes(1);
    expect(mfaFixture.verifyMFA).toHaveBeenCalledWith('123456');
  });

  it('does not offer a session challenge when MFA is disabled', () => {
    mfaFixture.settings = { enabled: false, verified: false, method: 'totp' };
    const { queryByLabelText } = wrap(<MFASettingsPage />);

    expect(queryByLabelText('session-authenticator-code')).toBeNull();
  });
});
