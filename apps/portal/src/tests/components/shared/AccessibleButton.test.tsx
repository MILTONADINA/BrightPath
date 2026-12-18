import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

import { AccessibleButton } from '@/components/shared/AccessibleButton';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AccessibleButton', () => {
  it('renders an enabled, clickable button named by its text', () => {
    const onClick = vi.fn();
    const { getByRole } = wrap(<AccessibleButton onClick={onClick}>Save Changes</AccessibleButton>);
    const button = getByRole('button', { name: 'Save Changes' });
    expect(button).toBeEnabled();
    expect(button).toHaveAttribute('aria-busy', 'false');
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('disables itself, marks busy and announces the loading text while loading', () => {
    const onClick = vi.fn();
    const { getByRole, getByText } = wrap(
      <AccessibleButton isLoading loadingText="Saving" onClick={onClick}>Save Changes</AccessibleButton>
    );
    const button = getByRole('button');
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(getByText('Saving')).toBeInTheDocument();
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('names an icon-only button by its aria-label', () => {
    const { getByRole } = wrap(
      <AccessibleButton size="icon" aria-label="Close dialog"><span className="icon">x</span></AccessibleButton>
    );
    expect(getByRole('button', { name: 'Close dialog' })).toBeInTheDocument();
  });
});
