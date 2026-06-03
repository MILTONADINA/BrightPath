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
  Skeleton: ({ sx }: { sx?: object }) => <div data-testid="skeleton" />,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => <div data-testid="card">{children}</div>,
  CardContent: ({ children, sx }: { children: React.ReactNode; sx?: object }) => <div data-testid="card-content">{children}</div>,
  CardHeader: ({ children }: { children: React.ReactNode }) => <div data-testid="card-header">{children}</div>,
}));

import { FormSkeleton } from '@/components/skeleton/FormSkeleton';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

describe('FormSkeleton (skeleton/FormSkeleton)', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<FormSkeleton />);
    expect(container).toBeTruthy();
  });

  it('renders a card wrapper', () => {
    wrap(<FormSkeleton />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('renders card header when showTitle=true (default)', () => {
    wrap(<FormSkeleton showTitle={true} />);
    expect(screen.getByTestId('card-header')).toBeTruthy();
  });

  it('does not render card header when showTitle=false', () => {
    wrap(<FormSkeleton showTitle={false} />);
    expect(screen.queryByTestId('card-header')).toBeNull();
  });

  it('renders skeleton elements', () => {
    wrap(<FormSkeleton fields={3} />);
    const skeletons = screen.getAllByTestId('skeleton');
    // 3 fields × 2 (label + input) + 2 buttons + 1 title = 9
    expect(skeletons.length).toBeGreaterThanOrEqual(7);
  });

  it('renders default 5 fields', () => {
    wrap(<FormSkeleton />);
    const skeletons = screen.getAllByTestId('skeleton');
    // 5 fields × 2 + 2 buttons + 1 title = 13
    expect(skeletons.length).toBeGreaterThanOrEqual(12);
  });

  it('renders custom field count', () => {
    const { rerender } = wrap(<FormSkeleton fields={2} />);
    const twoFieldSkeletons = screen.getAllByTestId('skeleton').length;

    rerender(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <FormSkeleton fields={4} />
        </MemoryRouter>
      </QueryClientProvider>
    );
    const fourFieldSkeletons = screen.getAllByTestId('skeleton').length;
    expect(fourFieldSkeletons).toBeGreaterThan(twoFieldSkeletons);
  });
});
