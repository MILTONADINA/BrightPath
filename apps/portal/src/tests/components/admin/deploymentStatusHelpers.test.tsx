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

import { getStatusIcon, getStatusBadge } from '@/components/admin/deploymentStatusHelpers';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('getStatusIcon', () => {
  it('returns CheckCircleIcon for pass status', () => {
    const { container } = wrap(<>{getStatusIcon('pass')}</>);
    expect(container.querySelector('svg')).toBeTruthy();
  });

  it('returns WarningIcon for warning status', () => {
    const { container } = wrap(<>{getStatusIcon('warning')}</>);
    expect(container.querySelector('svg')).toBeTruthy();
  });

  it('returns CancelIcon for fail status', () => {
    const { container } = wrap(<>{getStatusIcon('fail')}</>);
    expect(container.querySelector('svg')).toBeTruthy();
  });

  it('returns null for unknown status', () => {
    const result = getStatusIcon('unknown');
    expect(result).toBeNull();
  });
});

describe('getStatusBadge', () => {
  it('renders badge with default variant for pass', () => {
    const { getByTestId } = wrap(<>{getStatusBadge('pass')}</>);
    expect(getByTestId('badge').getAttribute('data-variant')).toBe('default');
  });

  it('renders badge with secondary variant for warning', () => {
    const { getByTestId } = wrap(<>{getStatusBadge('warning')}</>);
    expect(getByTestId('badge').getAttribute('data-variant')).toBe('secondary');
  });

  it('renders badge with destructive variant for fail', () => {
    const { getByTestId } = wrap(<>{getStatusBadge('fail')}</>);
    expect(getByTestId('badge').getAttribute('data-variant')).toBe('destructive');
  });

  it('renders badge with outline variant for unknown status', () => {
    const { getByTestId } = wrap(<>{getStatusBadge('unknown')}</>);
    expect(getByTestId('badge').getAttribute('data-variant')).toBe('outline');
  });

  it('renders uppercased status text in badge', () => {
    const { getByTestId } = wrap(<>{getStatusBadge('pass')}</>);
    expect(getByTestId('badge').textContent).toBe('PASS');
  });

  it('renders FAIL text for fail status', () => {
    const { getByTestId } = wrap(<>{getStatusBadge('fail')}</>);
    expect(getByTestId('badge').textContent).toBe('FAIL');
  });
});
