import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: any) => {
      const map: Record<string, string> = {
        'errors.generic': 'An error occurred',
        'errors.genericMessage': 'Something went wrong.',
        'common.retry': 'Retry',
        'common.reconnect': 'Reconnect',
        'common.resource': 'resource',
        'errors.network.connectionProblem': 'Connection Problem',
        'errors.network.connectionProblemMessage': 'Check your internet connection.',
        'errors.notFound.title': 'Not Found',
        'errors.permission.title': 'Permission Denied',
        'errors.permission.message': 'You do not have permission.',
        'errors.validation.title': 'Validation Error',
        'errors.validation.multipleErrors': 'Multiple errors occurred.',
        'errors.validation.fixAndRetry': 'Fix and Retry',
        'errors.technicalDetails': 'Technical Details',
      };
      if (key === 'errors.notFound.message') return `${opts?.resource || 'resource'} not found`;
      return map[key] || key;
    },
  }),
}));

vi.mock('@/lib/i18n-error-messages', () => ({
  useTranslatedError: () => () => null,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => (
    <button onClick={onClick} data-testid="button" {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, variant, ...props }: any) => (
    <div data-testid="alert" data-variant={variant} {...props}>{children}</div>
  ),
  AlertTitle: ({ children }: any) => <div data-testid="alert-title">{children}</div>,
  AlertDescription: ({ children }: any) => <div data-testid="alert-description">{children}</div>,
}));

import {
  ErrorState,
  NetworkErrorState,
  NotFoundErrorState,
  PermissionErrorState,
  ValidationErrorState,
} from '@/components/shared/ErrorState';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('ErrorState', () => {
  it('renders alert', () => {
    wrap(<ErrorState />);
    expect(screen.getByTestId('alert')).toBeTruthy();
  });

  it('shows custom title', () => {
    wrap(<ErrorState title="Custom Error" />);
    expect(screen.getByText('Custom Error')).toBeTruthy();
  });

  it('shows custom message', () => {
    wrap(<ErrorState message="Something specific went wrong." />);
    expect(screen.getByText('Something specific went wrong.')).toBeTruthy();
  });

  it('shows fallback title from translations', () => {
    wrap(<ErrorState />);
    expect(screen.getByText('An error occurred')).toBeTruthy();
  });

  it('shows retry button when retry provided', () => {
    wrap(<ErrorState retry={vi.fn()} />);
    expect(screen.getByTestId('button')).toBeTruthy();
  });

  it('does not show retry button when retry not provided', () => {
    wrap(<ErrorState />);
    expect(screen.queryByTestId('button')).toBeNull();
  });

  it('calls retry callback when clicked', () => {
    const retry = vi.fn();
    wrap(<ErrorState retry={retry} />);
    fireEvent.click(screen.getByTestId('button'));
    expect(retry).toHaveBeenCalled();
  });

  it('shows custom retry label', () => {
    wrap(<ErrorState retry={vi.fn()} retryLabel="Try Again" />);
    expect(screen.getByText('Try Again')).toBeTruthy();
  });

  it('shows children', () => {
    wrap(<ErrorState><span data-testid="child">extra</span></ErrorState>);
    expect(screen.getByTestId('child')).toBeTruthy();
  });

  it('shows error details when showDetails and error has stack', () => {
    const error = new Error('test error');
    error.stack = 'Error: test error\n  at test.js:1:1';
    wrap(<ErrorState error={error} showDetails />);
    expect(screen.getByText('Technical Details')).toBeTruthy();
  });

  it('does not show error details when showDetails is false', () => {
    const error = new Error('test error');
    error.stack = 'Error: test error\n  at test.js:1:1';
    wrap(<ErrorState error={error} showDetails={false} />);
    expect(screen.queryByText('Technical Details')).toBeNull();
  });
});

describe('NetworkErrorState', () => {
  it('renders with network error title', () => {
    wrap(<NetworkErrorState />);
    expect(screen.getByText('Connection Problem')).toBeTruthy();
  });

  it('renders reconnect button when retry provided', () => {
    wrap(<NetworkErrorState retry={vi.fn()} />);
    expect(screen.getByTestId('button')).toBeTruthy();
  });
});

describe('NotFoundErrorState', () => {
  it('renders with not found title', () => {
    wrap(<NotFoundErrorState />);
    expect(screen.getByText('Not Found')).toBeTruthy();
  });

  it('renders with resource name in message', () => {
    wrap(<NotFoundErrorState resourceName="Student" />);
    expect(screen.getByText(/Student/)).toBeTruthy();
  });
});

describe('PermissionErrorState', () => {
  it('renders with permission denied title', () => {
    wrap(<PermissionErrorState />);
    expect(screen.getByText('Permission Denied')).toBeTruthy();
  });
});

describe('ValidationErrorState', () => {
  it('renders with validation title', () => {
    wrap(<ValidationErrorState errors={['Field is required']} />);
    expect(screen.getByText('Validation Error')).toBeTruthy();
  });

  it('renders single error message', () => {
    wrap(<ValidationErrorState errors={['Name is required']} />);
    expect(screen.getByText('Name is required')).toBeTruthy();
  });

  it('renders multiple errors as list', () => {
    wrap(<ValidationErrorState errors={['Error one', 'Error two']} />);
    expect(screen.getByText('Error one')).toBeTruthy();
    expect(screen.getByText('Error two')).toBeTruthy();
  });

  it('shows retry button when retry provided', () => {
    wrap(<ValidationErrorState errors={['err']} retry={vi.fn()} />);
    expect(screen.getByTestId('button')).toBeTruthy();
  });
});
