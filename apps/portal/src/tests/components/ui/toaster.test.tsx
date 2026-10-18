import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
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

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

const toastFixture = vi.hoisted(() => ({
  toasts: [] as Array<Record<string, unknown>>,
  dismiss: vi.fn(),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({
    toasts: toastFixture.toasts,
    toast: vi.fn(),
    dismiss: toastFixture.dismiss,
  }),
}));

import { Toaster } from '@/components/ui/toaster';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('Toaster', () => {
  beforeEach(() => {
    toastFixture.toasts = [];
    toastFixture.dismiss.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<Toaster />);
    expect(container).toBeTruthy();
  });

  it('renders with empty toasts list', () => {
    const { container } = wrap(<Toaster />);
    expect(container).toBeTruthy();
  });

  it('renders destructive feedback as an error alert and supports dismissal', () => {
    toastFixture.toasts = [{
      id: 'toast-1',
      open: true,
      variant: 'destructive',
      title: 'Save failed',
      description: 'Please retry.',
    }];

    wrap(<Toaster />);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Save failed');
    expect(alert).toHaveTextContent('Please retry.');
    expect(alert).toHaveClass('MuiAlert-filledError');
    fireEvent.click(screen.getByRole('button', { name: /close/i }));
    expect(toastFixture.dismiss).toHaveBeenCalledWith('toast-1');
  });

  it('auto-dismisses visible feedback after the configured duration', () => {
    vi.useFakeTimers();
    toastFixture.toasts = [{ id: 'toast-2', open: true, title: 'Saved' }];
    wrap(<Toaster />);

    act(() => {
      vi.advanceTimersByTime(5000);
    });

    expect(toastFixture.dismiss).toHaveBeenCalledWith('toast-2');
  });
});
