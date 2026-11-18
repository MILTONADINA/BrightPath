import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen } from '@testing-library/react';

vi.mock('@/lib/offlineMode', () => ({
  isOffline: vi.fn(() => false),
  enableOfflineMode: vi.fn(),
  disableOfflineMode: vi.fn(),
}));

import { enableOfflineMode, disableOfflineMode, isOffline } from '@/lib/offlineMode';
import {
  OfflineRetirementBanner,
  OFFLINE_RETIREMENT_BODY,
  OFFLINE_RETIREMENT_TITLE,
} from './OfflineRetirementBanner';

/**
 * Feature 39 FR-002 (portal, LB-18): explicit full-width offline message,
 * announced to screen readers, not colour alone, no queued writes promised.
 */
describe('OfflineRetirementBanner FR-002', () => {
  beforeEach(() => {
    vi.mocked(isOffline).mockReturnValue(false);
    vi.mocked(enableOfflineMode).mockClear();
    vi.mocked(disableOfflineMode).mockClear();
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: true });
  });

  it('renders nothing visible while online but keeps the live region mounted', () => {
    render(<OfflineRetirementBanner />);
    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(screen.queryByTestId('offline-retirement-banner')).toBeNull();
  });

  it('announces the exact message inside the status region when the browser goes offline', () => {
    render(<OfflineRetirementBanner />);
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(
      'You are offline. Nothing was saved. Unsaved input on this device will be lost',
    );
    expect(screen.getByText(OFFLINE_RETIREMENT_TITLE)).toBeInTheDocument();
    expect(status).toHaveTextContent(OFFLINE_RETIREMENT_BODY);
    expect(enableOfflineMode).toHaveBeenCalledTimes(1);
  });

  it('never promises a later sync or a queued write', () => {
    vi.mocked(isOffline).mockReturnValue(true);
    render(<OfflineRetirementBanner />);
    const banner = screen.getByTestId('offline-retirement-banner');
    expect(banner.textContent).not.toMatch(/sync|queued|will be sent|saved offline/i);
  });

  it('carries the state with an icon and text, not colour alone', () => {
    vi.mocked(isOffline).mockReturnValue(true);
    render(<OfflineRetirementBanner />);
    const banner = screen.getByTestId('offline-retirement-banner');
    expect(banner.querySelector('svg')).not.toBeNull();
    expect(banner.textContent?.trim().length).toBeGreaterThan(0);
  });

  it('hides the message when the browser comes back online', () => {
    vi.mocked(isOffline).mockReturnValue(true);
    render(<OfflineRetirementBanner />);
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(screen.queryByTestId('offline-retirement-banner')).toBeNull();
    expect(disableOfflineMode).toHaveBeenCalledTimes(1);
  });
});
