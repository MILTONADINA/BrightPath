import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/lib/web-session/bff-ceremonies-client', () => ({ startRecovery: vi.fn() }));

import ResumeSignup, { RECOVERY_CONFIRMATION } from '@/pages/ResumeSignup';
import { startRecovery } from '@/lib/web-session/bff-ceremonies-client';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ResumeSignup', () => {
  beforeEach(() => {
    vi.mocked(startRecovery).mockReset();
  });

  const submit = (email: string) => {
    fireEvent.change(screen.getByLabelText(/Email address/), { target: { value: email } });
    fireEvent.click(screen.getByRole('button', { name: 'Send Sign-In Link' }));
  };

  it('rejects an invalid email locally without starting recovery', () => {
    wrap(<ResumeSignup />);
    expect(screen.getByRole('heading', { name: 'Resume Your Registration' })).toBeInTheDocument();
    submit('not-an-email');
    expect(screen.getByText('Please enter a valid email address')).toBeInTheDocument();
    expect(startRecovery).not.toHaveBeenCalled();
  });

  it('starts BFF recovery with the trimmed email and shows the identity-opaque confirmation', async () => {
    vi.mocked(startRecovery).mockResolvedValue({ ok: true, value: null });
    wrap(<ResumeSignup />);
    submit('  parent@school.edu  ');
    expect(await screen.findByRole('status')).toHaveTextContent(RECOVERY_CONFIRMATION);
    expect(startRecovery).toHaveBeenCalledWith('parent@school.edu');
    expect(screen.queryByRole('button', { name: 'Send Sign-In Link' })).toBeNull();
  });

  it('shows the try-again message, not the confirmation, when recovery is offline', async () => {
    vi.mocked(startRecovery).mockResolvedValue({ ok: false, failure: 'offline' });
    wrap(<ResumeSignup />);
    submit('parent@school.edu');
    expect(await screen.findByText('This request could not be completed. Please try again shortly.')).toBeInTheDocument();
    expect(screen.queryByRole('status')).toBeNull();
  });
});
