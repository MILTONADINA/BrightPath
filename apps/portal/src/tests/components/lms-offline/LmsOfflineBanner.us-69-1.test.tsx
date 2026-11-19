/**
 * US-69.1 (BP-BLUEPRINT-0672-AC-001, "Release 1 stores nothing on the
 * device"): the portal LMS offline state is a persistent, honest banner; it
 * stores, queues and replays nothing, and the preload/downloads surface is a
 * disabled placeholder only.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { LmsOfflineBanner } from '@/components/lms-offline/LmsOfflineBanner';
import { OfflineDownloadsPlaceholder } from '@/components/lms-offline/OfflineDownloadsPlaceholder';
import { LMS_OFFLINE_RELEASE1 } from '@/hooks/useLmsOffline';
import { renderWithQuery, setOnline } from './lms-offline-test-utils';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'school-1', getCurrentTenantId: () => 'tenant-1', hasRole: () => false }),
}));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' } }),
}));
vi.mock('@/hooks/useCapabilities', () => ({ useCapabilities: () => ({ canAccessRoute: () => false }) }));

vi.mock('@/hooks/useAssignments', () => ({
  useTeacherAssignments: () => ({ data: [], isLoading: false, error: null }),
}));
vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

const BANNER = 'You are offline. Nothing is saved on this device; unsaved changes will be lost.';

describe('US-69.1 portal release-1 offline state', () => {
  beforeEach(() => setOnline(true, false));
  afterEach(() => vi.restoreAllMocks());

  it('shows nothing while online and an empty polite live region', () => {
    render(<LmsOfflineBanner />);
    expect(screen.queryByTestId('lms-offline-banner')).not.toBeInTheDocument();
    const live = screen.getByTestId('lms-offline-live-region');
    expect(live).toHaveAttribute('aria-live', 'polite');
    expect(live).toHaveTextContent('');
  });

  it('shows the exact persistent banner text when the connection drops and announces it politely', () => {
    render(<LmsOfflineBanner />);
    setOnline(false);
    const banner = screen.getByTestId('lms-offline-banner');
    expect(within(banner).getByTestId('lms-offline-banner-text').textContent).toBe(BANNER);
    expect(banner).not.toHaveAttribute('role', 'alert');
    expect(screen.getByTestId('lms-offline-live-region')).toHaveTextContent(BANNER);
  });

  it('stays visible for as long as the browser is offline (persistent, not a toast)', () => {
    vi.useFakeTimers();
    render(<LmsOfflineBanner />);
    setOnline(false);
    vi.advanceTimersByTime(60_000);
    expect(screen.getByTestId('lms-offline-banner')).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('makes no saved-offline, queued or sync claim, offline or after reconnecting', () => {
    render(<LmsOfflineBanner />);
    setOnline(false);
    expect(document.body.textContent ?? '').not.toMatch(/saved offline|will sync|syncing|queued/i);
    setOnline(true);
    expect(screen.queryByTestId('lms-offline-banner')).not.toBeInTheDocument();
    expect(screen.getByTestId('lms-offline-live-region')).toHaveTextContent('You are back online.');
    expect(document.body.textContent ?? '').not.toMatch(/saved offline|will sync|syncing|queued/i);
  });

  it('writes nothing to localStorage, sessionStorage, IndexedDB or a service worker', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const idb = (globalThis as { indexedDB?: IDBFactory }).indexedDB;
    const idbOpen = idb ? vi.spyOn(idb, 'open') : null;
    const sw = (navigator as { serviceWorker?: ServiceWorkerContainer }).serviceWorker;
    const swRegister = sw ? vi.spyOn(sw, 'register') : null;
    render(<LmsOfflineBanner />);
    setOnline(false);
    setOnline(true);
    expect(setItem).not.toHaveBeenCalled();
    if (idbOpen) expect(idbOpen).not.toHaveBeenCalled();
    if (swRegister) expect(swRegister).not.toHaveBeenCalled();
    expect(LMS_OFFLINE_RELEASE1).toEqual({
      storesBusinessData: false,
      queuesWrites: false,
      preloadAvailable: false,
    });
  });

  it('moves focus to the banner only when nothing else holds focus', () => {
    const { unmount } = render(<LmsOfflineBanner />);
    (document.activeElement as HTMLElement | null)?.blur();
    setOnline(false);
    expect(document.activeElement).toBe(screen.getByTestId('lms-offline-banner'));
    unmount();

    setOnline(true, false);
    render(
      <>
        <textarea aria-label="Reply" />
        <LmsOfflineBanner />
      </>,
    );
    const reply = screen.getByLabelText('Reply');
    reply.focus();
    setOnline(false);
    expect(document.activeElement).toBe(reply);
  });

  it('is mounted on the declared AssignmentsDashboard page', async () => {
    const { default: AssignmentsDashboard } = await import('@/pages/lms/AssignmentsDashboard');
    setOnline(false, false);
    renderWithQuery(<AssignmentsDashboard />);
    expect(screen.getByTestId('lms-offline-banner')).toBeInTheDocument();
  });

  it('renders the preload/downloads surface only as a disabled, action-free placeholder', () => {
    render(<OfflineDownloadsPlaceholder />);
    const placeholder = screen.getByTestId('offline-downloads-placeholder');
    expect(placeholder).toHaveAttribute('aria-disabled', 'true');
    expect(within(placeholder).getByText('Not available in this release.')).toBeInTheDocument();
    expect(within(placeholder).queryByRole('button')).not.toBeInTheDocument();
    expect(within(placeholder).queryByRole('link')).not.toBeInTheDocument();
  });
});
