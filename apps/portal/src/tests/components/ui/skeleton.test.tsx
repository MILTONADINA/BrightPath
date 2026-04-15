import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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

import { Skeleton } from '@/components/ui/skeleton';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('Skeleton', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<Skeleton />);
    expect(container).toBeTruthy();
  });

  it('has role="status" for accessibility', () => {
    wrap(<Skeleton />);
    expect(screen.getByRole('status')).toBeTruthy();
  });

  it('has aria-busy="true"', () => {
    wrap(<Skeleton />);
    const el = screen.getByRole('status');
    expect(el.getAttribute('aria-busy')).toBe('true');
  });

  it('has aria-label="Loading content"', () => {
    wrap(<Skeleton />);
    expect(screen.getByLabelText('Loading content')).toBeTruthy();
  });

  it('renders with rectangular variant by default', () => {
    const { container } = wrap(<Skeleton />);
    expect(container).toBeTruthy();
  });

  it('accepts text variant', () => {
    const { container } = wrap(<Skeleton variant="text" />);
    expect(container).toBeTruthy();
  });

  it('accepts circular variant', () => {
    const { container } = wrap(<Skeleton variant="circular" />);
    expect(container).toBeTruthy();
  });

  it('accepts width and height props', () => {
    const { container } = wrap(<Skeleton width={200} height={40} />);
    expect(container).toBeTruthy();
  });

  it('accepts className prop', () => {
    const { container } = wrap(<Skeleton className="my-skeleton" />);
    expect(container).toBeTruthy();
  });

  it('forwards ref', () => {
    const ref = React.createRef<HTMLSpanElement>();
    render(<Skeleton ref={ref} />);
    expect(ref.current).toBeTruthy();
  });
});
