import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...props }: any) => (
    <span data-testid="badge" data-variant={variant} {...props}>{children}</span>
  ),
}));

import { getTransferStatusBadge } from '@/components/admin/bankTransferStatusBadge';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('getTransferStatusBadge', () => {
  it('renders badge for pending status', () => {
    const { getByTestId } = wrap(<>{getTransferStatusBadge('pending')}</>);
    const badge = getByTestId('badge');
    expect(badge).toBeTruthy();
    expect(badge.getAttribute('data-variant')).toBe('secondary');
  });

  it('renders badge for verified status', () => {
    const { getByTestId } = wrap(<>{getTransferStatusBadge('verified')}</>);
    const badge = getByTestId('badge');
    expect(badge.getAttribute('data-variant')).toBe('default');
  });

  it('renders badge for rejected status', () => {
    const { getByTestId } = wrap(<>{getTransferStatusBadge('rejected')}</>);
    const badge = getByTestId('badge');
    expect(badge.getAttribute('data-variant')).toBe('destructive');
  });

  it('renders badge for instructions_sent status', () => {
    const { getByTestId } = wrap(<>{getTransferStatusBadge('instructions_sent')}</>);
    const badge = getByTestId('badge');
    expect(badge.getAttribute('data-variant')).toBe('default');
  });

  it('falls back to pending for unknown status', () => {
    const { getByTestId } = wrap(<>{getTransferStatusBadge('unknown_status')}</>);
    const badge = getByTestId('badge');
    expect(badge.getAttribute('data-variant')).toBe('secondary');
  });

  it('displays the status text in the badge', () => {
    const { getByTestId } = wrap(<>{getTransferStatusBadge('pending')}</>);
    expect(getByTestId('badge').textContent).toContain('pending');
  });

  it('replaces underscore in status text', () => {
    const { getByTestId } = wrap(<>{getTransferStatusBadge('instructions_sent')}</>);
    // The component does status.replace('_', ' ')
    expect(getByTestId('badge').textContent).toContain('instructions sent');
  });
});
