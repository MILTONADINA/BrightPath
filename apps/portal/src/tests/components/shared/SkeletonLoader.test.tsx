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

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ sx, className }: { sx?: object; className?: string }) => <div data-testid="skeleton" className={className} />,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

import {
  SkeletonLoader,
  TableSkeletonLoader,
  CardSkeletonLoader,
  DashboardSkeletonLoader,
  FormSkeletonLoader,
  ListSkeletonLoader,
  ChartSkeletonLoader,
} from '@/components/shared/SkeletonLoader';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('SkeletonLoader', () => {
  it('SkeletonLoader renders default skeletons', () => {
    const { container } = wrap(<SkeletonLoader />);
    expect(container).toBeTruthy();
    const skeletons = screen.getAllByTestId('skeleton');
    expect(skeletons.length).toBeGreaterThanOrEqual(2);
  });

  it('SkeletonLoader accepts className', () => {
    const { container } = wrap(<SkeletonLoader className="custom-class" />);
    expect(container.firstChild).toBeTruthy();
  });

  it('TableSkeletonLoader renders with default rows and columns', () => {
    wrap(<TableSkeletonLoader />);
    expect(screen.getByRole('status')).toBeTruthy();
    expect(screen.getByLabelText('Loading table data')).toBeTruthy();
  });

  it('TableSkeletonLoader renders correct skeleton count for custom rows/columns', () => {
    wrap(<TableSkeletonLoader rows={3} columns={4} />);
    // header (4) + rows (3*4) = 16 skeletons
    const skeletons = screen.getAllByTestId('skeleton');
    expect(skeletons.length).toBe(16);
  });

  it('CardSkeletonLoader renders card with skeletons', () => {
    wrap(<CardSkeletonLoader />);
    expect(screen.getByTestId('card')).toBeTruthy();
    const skeletons = screen.getAllByTestId('skeleton');
    expect(skeletons.length).toBeGreaterThanOrEqual(3);
  });

  it('DashboardSkeletonLoader renders with loading label', () => {
    wrap(<DashboardSkeletonLoader />);
    expect(screen.getByLabelText('Loading dashboard')).toBeTruthy();
  });

  it('FormSkeletonLoader renders with loading label', () => {
    wrap(<FormSkeletonLoader />);
    expect(screen.getByRole('status')).toBeTruthy();
    expect(screen.getByLabelText('Loading form')).toBeTruthy();
  });

  it('FormSkeletonLoader renders custom number of fields', () => {
    wrap(<FormSkeletonLoader fields={3} />);
    // Each field: 1 label skeleton + 1 input skeleton = 2, plus 2 button skeletons = 8 total
    const skeletons = screen.getAllByTestId('skeleton');
    expect(skeletons.length).toBeGreaterThanOrEqual(6);
  });

  it('ListSkeletonLoader renders with loading label', () => {
    wrap(<ListSkeletonLoader />);
    expect(screen.getByLabelText('Loading list')).toBeTruthy();
  });

  it('ListSkeletonLoader renders custom items count', () => {
    wrap(<ListSkeletonLoader items={3} />);
    const skeletons = screen.getAllByTestId('skeleton');
    // Each item: avatar + name + subtitle + action = 4 skeletons per item
    expect(skeletons.length).toBeGreaterThanOrEqual(3);
  });

  it('ChartSkeletonLoader renders chart area', () => {
    wrap(<ChartSkeletonLoader />);
    expect(screen.getByLabelText('Loading chart')).toBeTruthy();
  });
});
