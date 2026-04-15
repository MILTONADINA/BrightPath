import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ ...props }: any) => <div data-testid="skeleton" {...props} />,
}));

import {
  StatCardSkeleton,
  TableRowSkeleton,
  CardSkeleton,
  FormSkeleton,
} from '@/components/shared/LoadingSkeleton';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('StatCardSkeleton', () => {
  it('renders a card', () => {
    wrap(<StatCardSkeleton />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('renders skeleton elements', () => {
    wrap(<StatCardSkeleton />);
    const skeletons = screen.getAllByTestId('skeleton');
    expect(skeletons.length).toBeGreaterThan(0);
  });

  it('renders card header', () => {
    wrap(<StatCardSkeleton />);
    expect(screen.getByTestId('card-header')).toBeTruthy();
  });

  it('renders card content', () => {
    wrap(<StatCardSkeleton />);
    expect(screen.getByTestId('card-content')).toBeTruthy();
  });
});

describe('TableRowSkeleton', () => {
  it('renders default 5 skeleton columns', () => {
    wrap(<TableRowSkeleton />);
    const skeletons = screen.getAllByTestId('skeleton');
    expect(skeletons).toHaveLength(5);
  });

  it('renders custom column count', () => {
    wrap(<TableRowSkeleton columns={3} />);
    const skeletons = screen.getAllByTestId('skeleton');
    expect(skeletons).toHaveLength(3);
  });

  it('renders 8 columns when columns=8', () => {
    wrap(<TableRowSkeleton columns={8} />);
    const skeletons = screen.getAllByTestId('skeleton');
    expect(skeletons).toHaveLength(8);
  });
});

describe('CardSkeleton', () => {
  it('renders a card', () => {
    wrap(<CardSkeleton />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('renders skeleton elements for header and content', () => {
    wrap(<CardSkeleton />);
    const skeletons = screen.getAllByTestId('skeleton');
    expect(skeletons.length).toBeGreaterThanOrEqual(4);
  });

  it('renders card header', () => {
    wrap(<CardSkeleton />);
    expect(screen.getByTestId('card-header')).toBeTruthy();
  });

  it('renders card content', () => {
    wrap(<CardSkeleton />);
    expect(screen.getByTestId('card-content')).toBeTruthy();
  });
});

describe('FormSkeleton', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<FormSkeleton />);
    expect(container.firstChild).toBeTruthy();
  });

  it('renders skeleton fields (4 field rows + submit button)', () => {
    wrap(<FormSkeleton />);
    // 4 fields × 2 skeletons each + 1 submit = 9
    const skeletons = screen.getAllByTestId('skeleton');
    expect(skeletons.length).toBeGreaterThanOrEqual(5);
  });

  it('renders 4 input skeleton pairs', () => {
    wrap(<FormSkeleton />);
    // 4 label + 4 input + 1 button = 9 skeletons
    const skeletons = screen.getAllByTestId('skeleton');
    expect(skeletons).toHaveLength(9);
  });
});
