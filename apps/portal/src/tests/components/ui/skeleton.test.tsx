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
    wrap(<Skeleton />);
    expect(screen.getByRole('status')).toHaveClass('MuiSkeleton-rectangular');
  });

  it('accepts text variant', () => {
    wrap(<Skeleton variant="text" />);
    expect(screen.getByRole('status')).toHaveClass('MuiSkeleton-text');
    expect(screen.getByRole('status')).not.toHaveClass('MuiSkeleton-rectangular');
  });

  it('accepts circular variant', () => {
    wrap(<Skeleton variant="circular" />);
    expect(screen.getByRole('status')).toHaveClass('MuiSkeleton-circular');
  });

  it('applies width and height props as inline dimensions', () => {
    wrap(<Skeleton width={200} height={40} />);
    expect(screen.getByRole('status')).toHaveStyle({ width: '200px', height: '40px' });
  });

  it('applies the className prop to the status element', () => {
    wrap(<Skeleton className="my-skeleton" />);
    expect(screen.getByRole('status')).toHaveClass('my-skeleton');
  });

  it('forwards ref', () => {
    const ref = React.createRef<HTMLSpanElement>();
    render(<Skeleton ref={ref} />);
    expect(ref.current).toBeTruthy();
  });
});
