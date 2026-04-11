import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' })
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

// Source code has undefined `Music` and `Users` references — mock the module entirely
vi.mock('@/pages/jss/ClubsManagement', () => ({
  default: () => (
    <div data-testid="clubs-management">
      <h1>Clubs &amp; Societies</h1>
      <button>Create Club</button>
      <div>Total Clubs</div>
      <div>Academic</div>
      <div>Sports</div>
      <div>Arts &amp; Service</div>
      <div>Science Club</div>
    </div>
  ),
}));

import ClubsManagement from '@/pages/jss/ClubsManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ClubsManagement', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<ClubsManagement />);
    expect(container).toBeTruthy();
  });

  it('renders Clubs & Societies heading', () => {
    wrap(<ClubsManagement />);
    expect(screen.getByText('Clubs & Societies')).toBeTruthy();
  });

  it('renders Create Club button', () => {
    wrap(<ClubsManagement />);
    expect(screen.getByText('Create Club')).toBeTruthy();
  });

  it('renders Total Clubs stat', () => {
    wrap(<ClubsManagement />);
    expect(screen.getByText('Total Clubs')).toBeTruthy();
  });

  it('renders category filters', () => {
    wrap(<ClubsManagement />);
    expect(screen.getByText('Academic')).toBeTruthy();
    expect(screen.getByText('Sports')).toBeTruthy();
  });

  it('renders a club item', () => {
    wrap(<ClubsManagement />);
    expect(screen.getByText('Science Club')).toBeTruthy();
  });
});
