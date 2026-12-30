import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import React from 'react';

const net = vi.hoisted(() => ({ online: true }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => net.online }));
vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: { children: React.ReactNode }) => <div role="alert">{children}</div>,
  AlertDescription: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

import { OfflineIndicator } from '@/components/OfflineIndicator';

describe('OfflineIndicator', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders nothing while online from the start', () => {
    net.online = true;
    const { container } = render(<OfflineIndicator />);
    act(() => { vi.advanceTimersByTime(3000); });
    expect(container).toBeEmptyDOMElement();
  });

  it('warns that nothing is saved on the device while offline', () => {
    net.online = false;
    render(<OfflineIndicator />);
    expect(screen.getByRole('alert')).toHaveTextContent('You are offline. Nothing is saved on this device.');
  });

  it('shows "Back online." on reconnection and hides it after 3 seconds', () => {
    net.online = false;
    const { rerender } = render(<OfflineIndicator />);
    net.online = true;
    rerender(<OfflineIndicator />);
    expect(screen.getByRole('alert')).toHaveTextContent('Back online.');
    act(() => { vi.advanceTimersByTime(2999); });
    expect(screen.getByRole('alert')).toBeInTheDocument();
    act(() => { vi.advanceTimersByTime(1); });
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
