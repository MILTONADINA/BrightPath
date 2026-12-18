import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const net = vi.hoisted(() => ({ isOnline: true }));
vi.mock('@/hooks/useOffline', () => ({ useNetworkStatus: () => net }));

import { OfflineIndicator, OfflineBanner, NetworkStatusBadge } from '@/components/mobile/OfflineIndicator';

describe('OfflineIndicator', () => {
  beforeEach(() => {
    net.isOnline = true;
  });

  it('OfflineIndicator renders nothing online and "You\'re offline" when offline', () => {
    const { container, rerender } = render(<OfflineIndicator />);
    expect(container.innerHTML).toBe('');
    net.isOnline = false;
    rerender(<OfflineIndicator />);
    expect(screen.getByText("You're offline")).toBeInTheDocument();
  });

  it('OfflineBanner renders nothing online and the nothing-is-saved warning offline', () => {
    const { container, rerender } = render(<OfflineBanner />);
    expect(container.innerHTML).toBe('');
    net.isOnline = false;
    rerender(<OfflineBanner />);
    expect(screen.getByText("You're currently offline")).toBeInTheDocument();
    expect(screen.getByText('Nothing is saved while you are offline. Reconnect and try again.')).toBeInTheDocument();
  });

  it('NetworkStatusBadge reads Online or Offline from the network status', () => {
    const { rerender } = render(<NetworkStatusBadge />);
    expect(screen.getByText('Online')).toBeInTheDocument();
    expect(screen.queryByText('Offline')).not.toBeInTheDocument();
    net.isOnline = false;
    rerender(<NetworkStatusBadge />);
    expect(screen.getByText('Offline')).toBeInTheDocument();
    expect(screen.queryByText('Online')).not.toBeInTheDocument();
  });
});
