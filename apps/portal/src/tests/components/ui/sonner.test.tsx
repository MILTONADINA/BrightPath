import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

// Mock sonner — the component wraps it
vi.mock('sonner', () => ({
  Toaster: ({ theme, position, toastOptions, ...props }: any) => (
    <div
      data-testid="sonner-toaster"
      data-theme={theme}
      data-position={position}
      {...props}
    />
  ),
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

// Mock theme provider
vi.mock('@/components/theme-provider', () => ({
  useTheme: () => ({ theme: 'light' }),
}));

// Mock toast config constants
vi.mock('@/lib/constants/toast-config', () => ({
  TOAST_PLACEMENT: 'top-right',
  TOAST_DURATION: 5000,
}));

import { Toaster, toast } from '@/components/ui/sonner';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('Toaster (sonner)', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<Toaster />);
    expect(container).toBeTruthy();
  });

  it('renders the sonner Toaster element', () => {
    const { getByTestId } = wrap(<Toaster />);
    expect(getByTestId('sonner-toaster')).toBeTruthy();
  });

  it('passes theme from useTheme to Sonner', () => {
    const { getByTestId } = wrap(<Toaster />);
    expect(getByTestId('sonner-toaster').getAttribute('data-theme')).toBe('light');
  });

  it('passes position prop', () => {
    const { getByTestId } = wrap(<Toaster />);
    expect(getByTestId('sonner-toaster').getAttribute('data-position')).toBe('top-right');
  });

  it('accepts additional props', () => {
    const { container } = wrap(<Toaster richColors />);
    expect(container).toBeTruthy();
  });
});

describe('toast export', () => {
  it('exports toast object', () => {
    expect(toast).toBeTruthy();
  });

  it('toast.error is callable', () => {
    toast.error('Error message');
    expect(toast.error).toHaveBeenCalledWith('Error message');
  });

  it('toast.success is callable', () => {
    toast.success('Success!');
    expect(toast.success).toHaveBeenCalledWith('Success!');
  });
});
