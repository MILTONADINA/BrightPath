import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

import { RetryError } from '@/components/common/RetryError';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('RetryError', () => {
  it('does not call onRetry until the Retry button is clicked', () => {
    const onRetry = vi.fn();
    wrap(<RetryError error="Something went wrong" onRetry={onRetry} />);
    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
    expect(onRetry).not.toHaveBeenCalled();
  });

  it('displays the error message', () => {
    wrap(<RetryError error="Network error occurred" onRetry={vi.fn()} />);
    expect(screen.getByText('Network error occurred')).toBeTruthy();
  });

  it('displays a Retry button', () => {
    wrap(<RetryError error="Some error" onRetry={vi.fn()} />);
    expect(screen.getByText('Retry')).toBeTruthy();
  });

  it('calls onRetry when Retry button is clicked', () => {
    const onRetry = vi.fn();
    wrap(<RetryError error="Some error" onRetry={onRetry} />);
    fireEvent.click(screen.getByText('Retry'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('renders with different error messages', () => {
    wrap(<RetryError error="Database connection failed" onRetry={vi.fn()} />);
    expect(screen.getByText('Database connection failed')).toBeTruthy();
  });

  it('calls onRetry multiple times on repeated clicks', () => {
    const onRetry = vi.fn();
    wrap(<RetryError error="Error" onRetry={onRetry} />);
    fireEvent.click(screen.getByText('Retry'));
    fireEvent.click(screen.getByText('Retry'));
    expect(onRetry).toHaveBeenCalledTimes(2);
  });
});
