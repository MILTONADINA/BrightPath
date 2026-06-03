import { describe, it, expect, vi, beforeEach } from 'vitest';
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

// Mock the IntersectionObserver hook
const mockUseIntersectionObserver = vi.fn().mockReturnValue({
  targetRef: { current: null },
  isIntersecting: false,
});

vi.mock('@/hooks/useIntersectionObserver', () => ({
  useIntersectionObserver: (...args: any[]) => mockUseIntersectionObserver(...args),
}));

import { InfiniteScroll } from '@/components/shared/InfiniteScroll';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('InfiniteScroll', () => {
  beforeEach(() => {
    mockUseIntersectionObserver.mockReturnValue({ targetRef: { current: null }, isIntersecting: false });
  });

  it('renders children', () => {
    wrap(
      <InfiniteScroll loadMore={vi.fn()} hasMore={false} isLoading={false}>
        <div data-testid="child">item</div>
      </InfiniteScroll>
    );
    expect(screen.getByTestId('child')).toBeTruthy();
  });

  it('shows no more items text when hasMore is false', () => {
    wrap(
      <InfiniteScroll loadMore={vi.fn()} hasMore={false} isLoading={false}>
        <div>item</div>
      </InfiniteScroll>
    );
    expect(screen.getByText('No more items to load')).toBeTruthy();
  });

  it('does not show no more items text when hasMore is true', () => {
    wrap(
      <InfiniteScroll loadMore={vi.fn()} hasMore={true} isLoading={false}>
        <div>item</div>
      </InfiniteScroll>
    );
    expect(screen.queryByText('No more items to load')).toBeNull();
  });

  it('shows loading indicator when hasMore and isLoading', () => {
    wrap(
      <InfiniteScroll loadMore={vi.fn()} hasMore={true} isLoading={true}>
        <div>item</div>
      </InfiniteScroll>
    );
    expect(screen.getByText('Loading more...')).toBeTruthy();
  });

  it('does not show loading indicator when isLoading is false', () => {
    wrap(
      <InfiniteScroll loadMore={vi.fn()} hasMore={true} isLoading={false}>
        <div>item</div>
      </InfiniteScroll>
    );
    expect(screen.queryByText('Loading more...')).toBeNull();
  });

  it('calls loadMore when intersecting and hasMore and not loading', () => {
    mockUseIntersectionObserver.mockReturnValue({ targetRef: { current: null }, isIntersecting: true });
    const loadMore = vi.fn();
    wrap(
      <InfiniteScroll loadMore={loadMore} hasMore={true} isLoading={false}>
        <div>item</div>
      </InfiniteScroll>
    );
    expect(loadMore).toHaveBeenCalled();
  });

  it('does not call loadMore when not intersecting', () => {
    mockUseIntersectionObserver.mockReturnValue({ targetRef: { current: null }, isIntersecting: false });
    const loadMore = vi.fn();
    wrap(
      <InfiniteScroll loadMore={loadMore} hasMore={true} isLoading={false}>
        <div>item</div>
      </InfiniteScroll>
    );
    expect(loadMore).not.toHaveBeenCalled();
  });

  it('does not call loadMore when isLoading is true', () => {
    mockUseIntersectionObserver.mockReturnValue({ targetRef: { current: null }, isIntersecting: true });
    const loadMore = vi.fn();
    wrap(
      <InfiniteScroll loadMore={loadMore} hasMore={true} isLoading={true}>
        <div>item</div>
      </InfiniteScroll>
    );
    expect(loadMore).not.toHaveBeenCalled();
  });

  it('does not call loadMore when hasMore is false', () => {
    mockUseIntersectionObserver.mockReturnValue({ targetRef: { current: null }, isIntersecting: true });
    const loadMore = vi.fn();
    wrap(
      <InfiniteScroll loadMore={loadMore} hasMore={false} isLoading={false}>
        <div>item</div>
      </InfiniteScroll>
    );
    expect(loadMore).not.toHaveBeenCalled();
  });

  it('renders multiple children', () => {
    wrap(
      <InfiniteScroll loadMore={vi.fn()} hasMore={false} isLoading={false}>
        <div data-testid="item-1">one</div>
        <div data-testid="item-2">two</div>
      </InfiniteScroll>
    );
    expect(screen.getByTestId('item-1')).toBeTruthy();
    expect(screen.getByTestId('item-2')).toBeTruthy();
  });

  it('passes threshold and rootMargin to useIntersectionObserver', () => {
    wrap(
      <InfiniteScroll loadMore={vi.fn()} hasMore={true} isLoading={false}>
        <div>item</div>
      </InfiniteScroll>
    );
    expect(mockUseIntersectionObserver).toHaveBeenCalledWith(
      expect.objectContaining({ threshold: 0.1, rootMargin: '100px' })
    );
  });
});
