import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => (
    <button data-testid="button" onClick={onClick} {...props}>{children}</button>
  )
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

import { QueryErrorFallback } from '@/components/errors/QueryErrorFallback';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement, qc?: QueryClient) => render(
  <QueryClientProvider client={qc ?? makeQc()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('QueryErrorFallback', () => {
  const testError = new Error('Failed to fetch data');
  const resetError = vi.fn();

  it('renders without crashing', () => {
    const { container } = wrap(<QueryErrorFallback error={testError} resetError={resetError} />);
    expect(container).toBeTruthy();
  });

  it('renders the "Failed to load data" title', () => {
    const { getAllByText } = wrap(<QueryErrorFallback error={testError} resetError={resetError} />);
    expect(getAllByText('Failed to load data').length).toBeGreaterThan(0);
  });

  it('displays the error message', () => {
    const { getAllByText } = wrap(<QueryErrorFallback error={testError} resetError={resetError} />);
    expect(getAllByText(/Failed to fetch data/).length).toBeGreaterThan(0);
  });

  it('renders Retry button', () => {
    const { getByText } = wrap(<QueryErrorFallback error={testError} resetError={resetError} />);
    expect(getByText('Retry')).toBeTruthy();
  });

  it('renders Dismiss button', () => {
    const { getByText } = wrap(<QueryErrorFallback error={testError} resetError={resetError} />);
    expect(getByText('Dismiss')).toBeTruthy();
  });

  it('calls resetError when Dismiss is clicked', () => {
    const onReset = vi.fn();
    const { getByText } = wrap(<QueryErrorFallback error={testError} resetError={onReset} />);
    fireEvent.click(getByText('Dismiss'));
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('calls resetError when Retry is clicked', () => {
    const qc = makeQc();
    const invalidateSpy = vi.spyOn(qc, 'invalidateQueries');
    const onReset = vi.fn();
    const { getByText } = wrap(<QueryErrorFallback error={testError} resetError={onReset} queryKey={['test-key']} />, qc);
    fireEvent.click(getByText('Retry'));
    expect(onReset).toHaveBeenCalledTimes(1);
    expect(invalidateSpy).toHaveBeenCalled();
  });

  it('handles error with unknown message gracefully', () => {
    const unknownError = new Error('');
    const { getByText } = wrap(<QueryErrorFallback error={unknownError} resetError={resetError} />);
    expect(getByText(/Unknown error occurred/)).toBeTruthy();
  });
});
