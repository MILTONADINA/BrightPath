import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';

const h = vi.hoisted(() => ({
  isOffline: vi.fn(),
  enableOfflineMode: vi.fn(),
  disableOfflineMode: vi.fn(),
}));

vi.mock('@/lib/offlineMode', () => ({
  isOffline: h.isOffline,
  enableOfflineMode: h.enableOfflineMode,
  disableOfflineMode: h.disableOfflineMode,
}));

import { OfflineIndicator, OFFLINE_BANNER_TEXT } from '@/components/offline/OfflineIndicator';

describe('OfflineIndicator', () => {
  beforeEach(() => {
    h.isOffline.mockReset();
    h.enableOfflineMode.mockReset();
    h.disableOfflineMode.mockReset();
  });

  it('renders nothing while online', () => {
    h.isOffline.mockReturnValue(false);
    const { container } = render(<OfflineIndicator />);
    expect(container.textContent).toBe('');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('announces politely that nothing is saved on the device when starting offline', () => {
    h.isOffline.mockReturnValue(true);
    render(<OfflineIndicator />);
    const banner = screen.getByRole('status');
    expect(banner).toHaveTextContent(OFFLINE_BANNER_TEXT);
    expect(banner).toHaveAttribute('aria-live', 'polite');
    expect(OFFLINE_BANNER_TEXT).toBe('You are offline. Nothing is saved on this device.');
  });

  it('shows the banner on an offline event and removes it on an online event, toggling offline mode', () => {
    h.isOffline.mockReturnValue(false);
    render(<OfflineIndicator />);
    act(() => { window.dispatchEvent(new Event('offline')); });
    expect(screen.getByRole('status')).toHaveTextContent(OFFLINE_BANNER_TEXT);
    expect(h.enableOfflineMode).toHaveBeenCalledTimes(1);
    act(() => { window.dispatchEvent(new Event('online')); });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(h.disableOfflineMode).toHaveBeenCalledTimes(1);
  });
});
