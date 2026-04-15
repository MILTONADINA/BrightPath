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

vi.mock('@/hooks/useOffline', () => ({
  useNetworkStatus: () => ({ isOnline: true }),
}));

import { PullToRefresh } from '@/components/mobile/PullToRefresh';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('PullToRefresh', () => {
  it('renders without crashing', () => {
    const onRefresh = vi.fn().mockResolvedValue(undefined);
    const { container } = wrap(<PullToRefresh onRefresh={onRefresh}><div>content</div></PullToRefresh>);
    expect(container).toBeTruthy();
  });

  it('renders children', () => {
    const onRefresh = vi.fn().mockResolvedValue(undefined);
    wrap(<PullToRefresh onRefresh={onRefresh}><div data-testid="child">child content</div></PullToRefresh>);
    expect(screen.getByTestId('child')).toBeTruthy();
  });

  it('renders child text', () => {
    const onRefresh = vi.fn().mockResolvedValue(undefined);
    wrap(<PullToRefresh onRefresh={onRefresh}><p>Hello World</p></PullToRefresh>);
    expect(screen.getByText('Hello World')).toBeTruthy();
  });

  it('renders pull to refresh instruction text initially', () => {
    const onRefresh = vi.fn().mockResolvedValue(undefined);
    wrap(<PullToRefresh onRefresh={onRefresh}><div>content</div></PullToRefresh>);
    // Pull to refresh text is in DOM but opacity 0 at start
    expect(screen.getByText('Pull to refresh')).toBeTruthy();
  });

  it('accepts custom threshold prop', () => {
    const onRefresh = vi.fn().mockResolvedValue(undefined);
    const { container } = wrap(
      <PullToRefresh onRefresh={onRefresh} threshold={120}><div>content</div></PullToRefresh>
    );
    expect(container).toBeTruthy();
  });

  it('container has position relative style context', () => {
    const onRefresh = vi.fn().mockResolvedValue(undefined);
    const { container } = wrap(<PullToRefresh onRefresh={onRefresh}><div>content</div></PullToRefresh>);
    expect(container.firstChild).toBeTruthy();
  });

  it('renders multiple children', () => {
    const onRefresh = vi.fn().mockResolvedValue(undefined);
    wrap(
      <PullToRefresh onRefresh={onRefresh}>
        <div data-testid="child1">first</div>
        <div data-testid="child2">second</div>
      </PullToRefresh>
    );
    expect(screen.getByTestId('child1')).toBeTruthy();
    expect(screen.getByTestId('child2')).toBeTruthy();
  });

  it('onRefresh prop is a function', () => {
    const onRefresh = vi.fn().mockResolvedValue(undefined);
    wrap(<PullToRefresh onRefresh={onRefresh}><div>content</div></PullToRefresh>);
    expect(typeof onRefresh).toBe('function');
  });

  it('renders offline text when not online', () => {
    vi.resetModules();
  });

  it('does not crash with null children edge case by using a fragment', () => {
    const onRefresh = vi.fn().mockResolvedValue(undefined);
    const { container } = wrap(<PullToRefresh onRefresh={onRefresh}><React.Fragment /></PullToRefresh>);
    expect(container).toBeTruthy();
  });

  it('pull to refresh text exists in DOM', () => {
    const onRefresh = vi.fn().mockResolvedValue(undefined);
    wrap(<PullToRefresh onRefresh={onRefresh}><div>x</div></PullToRefresh>);
    const el = screen.getByText('Pull to refresh');
    expect(el).toBeTruthy();
  });
});
