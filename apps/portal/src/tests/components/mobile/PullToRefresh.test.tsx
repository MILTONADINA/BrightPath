import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';

const net = vi.hoisted(() => ({ isOnline: true, reportActionError: vi.fn() }));

vi.mock('@/hooks/useOffline', () => ({
  useNetworkStatus: () => ({ isOnline: net.isOnline }),
}));

vi.mock('@/components/shared/guardAction', () => ({
  reportActionError: net.reportActionError,
}));

import { PullToRefresh } from '@/components/mobile/PullToRefresh';

function renderPull(props: { threshold?: number; children?: ReactNode; onRefresh?: () => Promise<void> } = {}) {
  const onRefresh = props.onRefresh ?? vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
  render(
    <PullToRefresh onRefresh={onRefresh} threshold={props.threshold}>
      {props.children ?? <div data-testid="child">child content</div>}
    </PullToRefresh>,
  );
  return { onRefresh, surface: screen.getByTestId('child').parentElement!.parentElement! };
}

function pull(surface: HTMLElement, distance: number) {
  fireEvent.touchStart(surface, { touches: [{ clientY: 100 }] });
  fireEvent.touchMove(surface, { touches: [{ clientY: 100 + distance }] });
}

describe('PullToRefresh', () => {
  beforeEach(() => {
    net.isOnline = true;
    net.reportActionError.mockReset();
    window.scrollY = 0;
  });

  it('renders multiple children and the idle pull instruction', () => {
    renderPull({
      children: (
        <>
          <div data-testid="child">first</div>
          <p>Hello World</p>
        </>
      ),
    });
    expect(screen.getByTestId('child')).toHaveTextContent('first');
    expect(screen.getByText('Hello World')).toBeInTheDocument();
    expect(screen.getByText('Pull to refresh')).toBeInTheDocument();
    expect(screen.queryByText('Release to refresh')).toBeNull();
  });

  it('refreshes exactly once when pulled past the default threshold (80px) and released', async () => {
    const { onRefresh, surface } = renderPull();
    pull(surface, 90);
    expect(screen.getByText('Release to refresh')).toBeInTheDocument();
    fireEvent.touchEnd(surface);
    await waitFor(() => expect(onRefresh).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByText('Pull to refresh')).toBeInTheDocument());
  });

  it('does not refresh when released short of the threshold', () => {
    const { onRefresh, surface } = renderPull();
    pull(surface, 50);
    expect(screen.getByText('Pull to refresh')).toBeInTheDocument();
    fireEvent.touchEnd(surface);
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it('accepts custom threshold prop: 90px does not trigger a 120px threshold, 130px does', async () => {
    const { onRefresh, surface } = renderPull({ threshold: 120 });
    pull(surface, 90);
    fireEvent.touchEnd(surface);
    expect(onRefresh).not.toHaveBeenCalled();
    pull(surface, 130);
    fireEvent.touchEnd(surface);
    await waitFor(() => expect(onRefresh).toHaveBeenCalledTimes(1));
  });

  it('does not start a pull when the page is scrolled down', () => {
    window.scrollY = 200;
    const { onRefresh, surface } = renderPull();
    pull(surface, 150);
    fireEvent.touchEnd(surface);
    expect(onRefresh).not.toHaveBeenCalled();
    expect(screen.getByText('Pull to refresh')).toBeInTheDocument();
  });

  it('renders offline text when not online and never calls onRefresh', () => {
    net.isOnline = false;
    const { onRefresh, surface } = renderPull();
    expect(screen.getByText('Offline')).toBeInTheDocument();
    expect(screen.queryByText('Pull to refresh')).toBeNull();
    pull(surface, 150);
    fireEvent.touchEnd(surface);
    expect(onRefresh).not.toHaveBeenCalled();
  });

  it('reports a failed refresh through the shared action-error reporter', async () => {
    const failure = new Error('refresh failed upstream');
    const { surface } = renderPull({ onRefresh: vi.fn<() => Promise<void>>().mockRejectedValue(failure) });
    pull(surface, 100);
    fireEvent.touchEnd(surface);
    await waitFor(() => expect(net.reportActionError).toHaveBeenCalledWith(failure, 'Refresh failed'));
  });
});
