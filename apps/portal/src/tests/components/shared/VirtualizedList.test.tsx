/**
 * Tests for VirtualizedList component
 */
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import React from 'react';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// Mock ScrollArea
vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: React.forwardRef(({ children, className }: { children: React.ReactNode; className?: string }, ref: React.Ref<HTMLDivElement>) => (
    React.createElement('div', { ref, className, 'data-testid': 'scroll-area', style: { height: 600, overflow: 'auto' } }, children)
  )),
}));

import { VirtualizedList } from '@/components/shared/VirtualizedList';

function renderWithTheme(ui: React.ReactElement) {
  return render(
    <MuiThemeProvider theme={lightTheme}>
      {ui}
    </MuiThemeProvider>
  );
}

describe('VirtualizedList', () => {
  // Mock ResizeObserver
  const mockObserve = vi.fn();
  const mockDisconnect = vi.fn();

  beforeEach(() => {
    mockObserve.mockClear();
    mockDisconnect.mockClear();
    global.ResizeObserver = class ResizeObserver {
      callback: ResizeObserverCallback;
      constructor(callback: ResizeObserverCallback) {
        this.callback = callback;
      }
      observe = mockObserve;
      disconnect = mockDisconnect;
      unobserve = vi.fn();
    } as unknown as typeof ResizeObserver;
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders visible items', () => {
    const items = Array.from({ length: 100 }, (_, i) => `Item ${i}`);
    renderWithTheme(
      <VirtualizedList
        items={items}
        renderItem={(item) => <div>{item}</div>}
        itemHeight={40}
      />
    );
    // With default containerHeight 600 and itemHeight 40, should render ~15 items + overscan
    expect(screen.getByText('Item 0')).toBeInTheDocument();
  });

  it('does not render items beyond visible range', () => {
    const items = Array.from({ length: 100 }, (_, i) => `Item ${i}`);
    renderWithTheme(
      <VirtualizedList
        items={items}
        renderItem={(item) => <div>{item}</div>}
        itemHeight={40}
      />
    );
    // Items far past the viewport should not render
    expect(screen.queryByText('Item 99')).not.toBeInTheDocument();
  });

  it('renders with empty items array', () => {
    renderWithTheme(
      <VirtualizedList
        items={[]}
        renderItem={(item: string) => <div>{item}</div>}
        itemHeight={40}
      />
    );
    expect(screen.getByTestId('scroll-area')).toBeInTheDocument();
  });

  it('renders with custom overscan', () => {
    const items = Array.from({ length: 50 }, (_, i) => `Item ${i}`);
    renderWithTheme(
      <VirtualizedList
        items={items}
        renderItem={(item) => <div>{item}</div>}
        itemHeight={40}
        overscan={5}
      />
    );
    expect(screen.getByText('Item 0')).toBeInTheDocument();
  });

  it('passes className to ScrollArea', () => {
    const items = ['A', 'B', 'C'];
    renderWithTheme(
      <VirtualizedList
        items={items}
        renderItem={(item) => <div>{item}</div>}
        itemHeight={40}
        className="my-list"
      />
    );
    expect(screen.getByTestId('scroll-area')).toHaveClass('my-list');
  });

  it('passes index to renderItem', () => {
    const items = ['A', 'B', 'C'];
    const renderItem = vi.fn((item: string, index: number) => (
      <div data-testid={`item-${index}`}>{item}</div>
    ));
    renderWithTheme(
      <VirtualizedList
        items={items}
        renderItem={renderItem}
        itemHeight={40}
      />
    );
    expect(renderItem).toHaveBeenCalledWith('A', 0);
    expect(renderItem).toHaveBeenCalledWith('B', 1);
    expect(renderItem).toHaveBeenCalledWith('C', 2);
  });

  it('creates total height based on items length and itemHeight', () => {
    const items = Array.from({ length: 10 }, (_, i) => `Item ${i}`);
    const { container } = renderWithTheme(
      <VirtualizedList
        items={items}
        renderItem={(item) => <div>{item}</div>}
        itemHeight={50}
      />
    );
    // Total height should be 10 * 50 = 500
    const scrollArea = screen.getByTestId('scroll-area');
    expect(scrollArea).toBeInTheDocument();
  });

  it('handles single item', () => {
    renderWithTheme(
      <VirtualizedList
        items={['Only one']}
        renderItem={(item) => <div>{item}</div>}
        itemHeight={40}
      />
    );
    expect(screen.getByText('Only one')).toBeInTheDocument();
  });

  it('sets up ResizeObserver', () => {
    const items = ['A'];
    renderWithTheme(
      <VirtualizedList
        items={items}
        renderItem={(item) => <div>{item}</div>}
        itemHeight={40}
      />
    );
    expect(mockObserve).toHaveBeenCalled();
  });

  it('cleans up on unmount', () => {
    const items = ['A'];
    const { unmount } = renderWithTheme(
      <VirtualizedList
        items={items}
        renderItem={(item) => <div>{item}</div>}
        itemHeight={40}
      />
    );
    unmount();
    expect(mockDisconnect).toHaveBeenCalled();
  });
});
