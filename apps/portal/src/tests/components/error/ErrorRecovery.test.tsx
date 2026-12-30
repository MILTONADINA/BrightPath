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

vi.mock('@/lib/error-recovery', () => ({
  getRecoveryStrategy: (error: unknown) => ({
    canRetry: true,
    shouldShowRetry: true,
    message: error instanceof Error ? error.message : 'An error occurred',
    action: null
  }),
  retryWithBackoff: vi.fn().mockResolvedValue(undefined)
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>,
  AlertTitle: ({ children, ...props }: any) => <div data-testid="alerttitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} {...props}>{children}</button>
  )
}));

import { ErrorRecovery } from '@/components/error/ErrorRecovery';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ErrorRecovery', () => {
  it('with a retryable strategy but no handlers, shows the error message without Retry or Dismiss buttons', () => {
    const { getByTestId, getByText, queryByText } = wrap(<ErrorRecovery error={new Error('Test failure')} context="Saving grades" />);
    expect(getByTestId('alert')).toBeTruthy();
    expect(getByText('Test failure')).toBeTruthy();
    expect(getByText('Context: Saving grades')).toBeTruthy();
    expect(queryByText('Retry')).toBeNull();
    expect(queryByText('Dismiss')).toBeNull();
  });

  it('renders error alert when retry is available', () => {
    const onRetry = vi.fn().mockResolvedValue(undefined);
    const { getByTestId } = wrap(<ErrorRecovery error={new Error('Network error')} onRetry={onRetry} />);
    expect(getByTestId('alert')).toBeTruthy();
  });

  it('displays error title', () => {
    const onRetry = vi.fn().mockResolvedValue(undefined);
    const { getByText } = wrap(<ErrorRecovery error={new Error('Network error')} onRetry={onRetry} />);
    expect(getByText('Error')).toBeTruthy();
  });

  it('displays error message from strategy', () => {
    const onRetry = vi.fn().mockResolvedValue(undefined);
    const { getByText } = wrap(<ErrorRecovery error={new Error('Network error')} onRetry={onRetry} />);
    expect(getByText('Network error')).toBeTruthy();
  });

  it('renders Retry button when onRetry is provided', () => {
    const onRetry = vi.fn().mockResolvedValue(undefined);
    const { getByText } = wrap(<ErrorRecovery error={new Error('error')} onRetry={onRetry} />);
    expect(getByText('Retry')).toBeTruthy();
  });

  it('renders Dismiss button when onDismiss is provided', () => {
    const { getByText } = wrap(<ErrorRecovery error={new Error('error')} onDismiss={vi.fn()} />);
    expect(getByText('Dismiss')).toBeTruthy();
  });

  it('calls onDismiss when Dismiss is clicked', () => {
    const onDismiss = vi.fn();
    const { getByText } = wrap(<ErrorRecovery error={new Error('error')} onDismiss={onDismiss} />);
    fireEvent.click(getByText('Dismiss'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('displays context text when provided', () => {
    const { getByText } = wrap(
      <ErrorRecovery error={new Error('error')} onDismiss={vi.fn()} context="Loading students" />
    );
    expect(getByText('Context: Loading students')).toBeTruthy();
  });
});
