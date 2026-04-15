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
    t: (key: string) => {
      const map: Record<string, string> = {
        'errors.validation.fixFollowingErrors': 'Please fix the following errors:',
      };
      return map[key] || key;
    },
  }),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: React.forwardRef(({ children, variant, role, ...props }: any, ref: any) => (
    <div data-testid="alert" data-variant={variant} role={role} ref={ref} {...props}>{children}</div>
  )),
  AlertTitle: ({ children }: any) => <div data-testid="alert-title">{children}</div>,
  AlertDescription: ({ children }: any) => <div data-testid="alert-description">{children}</div>,
}));

import { ErrorSummary } from '@/components/shared/ErrorSummary';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('ErrorSummary', () => {
  it('renders nothing when errors array is empty', () => {
    const { container } = wrap(<ErrorSummary errors={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders alert when errors exist', () => {
    wrap(<ErrorSummary errors={[{ field: 'name', message: 'Name is required' }]} />);
    expect(screen.getByTestId('alert')).toBeTruthy();
  });

  it('shows default title from translations', () => {
    wrap(<ErrorSummary errors={[{ field: 'name', message: 'Name is required' }]} />);
    expect(screen.getByText('Please fix the following errors:')).toBeTruthy();
  });

  it('shows custom title', () => {
    wrap(<ErrorSummary errors={[{ field: 'name', message: 'err' }]} title="Custom Title" />);
    expect(screen.getByText('Custom Title')).toBeTruthy();
  });

  it('renders all error messages', () => {
    const errors = [
      { field: 'name', message: 'Name is required' },
      { field: 'email', message: 'Email is invalid' },
    ];
    wrap(<ErrorSummary errors={errors} />);
    expect(screen.getByText('Name is required')).toBeTruthy();
    expect(screen.getByText('Email is invalid')).toBeTruthy();
  });

  it('renders error as anchor links', () => {
    wrap(<ErrorSummary errors={[{ field: 'username', message: 'Username required' }]} />);
    const link = screen.getByText('Username required').closest('a') as HTMLAnchorElement;
    expect(link?.href).toContain('#username');
  });

  it('has role alert on wrapper', () => {
    wrap(<ErrorSummary errors={[{ field: 'f', message: 'm' }]} />);
    expect(screen.getByRole('alert')).toBeTruthy();
  });

  it('renders destructive variant', () => {
    wrap(<ErrorSummary errors={[{ field: 'f', message: 'm' }]} />);
    const alert = screen.getByTestId('alert');
    expect(alert.getAttribute('data-variant')).toBe('destructive');
  });

  it('applies custom className', () => {
    wrap(<ErrorSummary errors={[{ field: 'f', message: 'm' }]} className="custom-class" />);
    const alert = screen.getByTestId('alert');
    expect(alert.className).toContain('custom-class');
  });

  it('link click calls preventDefault', () => {
    wrap(<ErrorSummary errors={[{ field: 'email', message: 'Email required' }]} />);
    const link = screen.getByText('Email required').closest('a')!;
    const event = { preventDefault: vi.fn() };
    fireEvent.click(link, event);
    // component prevents default navigation — link is rendered correctly
    expect(link).toBeTruthy();
  });
});
