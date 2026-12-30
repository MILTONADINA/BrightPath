import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useUnsavedInputGuard, UNSAVED_INPUT_LOST_MESSAGE } from '@/hooks/useUnsavedInputGuard';
import App from '@/App';

const mocks = vi.hoisted(() => ({
  Provider: ({ children }: { children: unknown }) => children,
  endSession: vi.fn().mockResolvedValue(undefined),
  fetchUserData: vi.fn(),
  invalidateUserDataRequests: vi.fn(),
  createSafetyTimeout: vi.fn(),
}));

// Keep App, AuthenticatedApplication, AuthProvider, routing, guard and Sonner
// real. Substitute unrelated shell contents and external session effects only.
vi.mock('react-redux', () => ({ Provider: mocks.Provider }));
vi.mock('@/store', () => ({ store: {} }));
vi.mock('@/lib/env/validate-authenticated', () => ({ validateAuthenticatedEnvironment: vi.fn() }));
vi.mock('@/lib/auth/terminal-unauthorized-handler', () => ({}));
vi.mock('@/contexts/auth-helpers', () => ({
  signOutUser: mocks.endSession,
  signInUser: vi.fn(),
  signUpUser: vi.fn(),
}));
vi.mock('@/contexts/useSessionManager', () => ({
  useSessionManager: () => ({ createSafetyTimeout: mocks.createSafetyTimeout }),
}));
vi.mock('@/contexts/useProfileManager', () => ({
  useProfileManager: () => ({
    fetchUserData: mocks.fetchUserData,
    invalidateUserDataRequests: mocks.invalidateUserDataRequests,
  }),
}));
vi.mock('@/lib/posthog', () => ({ trackEvent: vi.fn() }));
vi.mock('@/components/ui/tooltip', () => ({ TooltipProvider: mocks.Provider }));
vi.mock('@/components/onboarding/TourProvider', () => ({ TourProvider: mocks.Provider }));
vi.mock('@/components/AppWrapper', () => ({ AppWrapper: mocks.Provider }));
vi.mock('@/layouts/PortalPrincipalBoundary', () => ({ PortalPrincipalBoundary: mocks.Provider }));
vi.mock('@/components/exports/CohortExportRequestHost', () => ({
  CohortExportRequestHost: () => null,
}));
vi.mock('@/components/pwa/PWAInstallPrompt', () => ({ PWAInstallPrompt: () => null }));
vi.mock('@/components/pwa/UpdateNotification', () => ({ UpdateNotification: () => null }));
vi.mock('@/components/pwa/SplashScreen', () => ({ SplashScreen: () => null }));
vi.mock('@/components/offline/OfflineRetirementBanner', () => ({
  OfflineRetirementBanner: () => null,
}));
vi.mock('@/components/common/RealtimeToast', () => ({ RealtimeToast: () => null }));
vi.mock('@/pages/Index', () => ({ default: () => <h1>Public launcher</h1> }));
vi.mock('@/routes', () => ({ AppRoutes: Editor }));

function Editor() {
  const [draft, setDraft] = useState('');
  const { signOut } = useAuth();
  useUnsavedInputGuard(draft !== '');
  return (
    <>
      <input aria-label="Draft" value={draft} onChange={(event) => setDraft(event.target.value)} />
      <button type="button" onClick={() => void signOut({ forced: true })}>
        Forced end
      </button>
    </>
  );
}

beforeAll(() => {
  Object.defineProperty(window, 'location', {
    configurable: true,
    get: () => new URL(document.URL),
  });
});

beforeEach(() => {
  vi.clearAllMocks();
  window.history.replaceState(null, '', '/editor');
});

describe('App forced-session loss notice', () => {
  it('keeps the real loss notice visible after the authenticated branch unmounts at /', async () => {
    render(<App />);
    fireEvent.change(await screen.findByLabelText('Draft', {}, { timeout: 10000 }), {
      target: { value: 'unsaved private input' },
    });
    expect(screen.getAllByRole('region', { name: /^Notifications/ })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Forced end' }));

    expect(await screen.findByRole('heading', { name: 'Public launcher' })).toBeVisible();
    expect(new URL(document.URL).pathname).toBe('/');
    expect(mocks.endSession).toHaveBeenCalledTimes(1);
    expect(screen.queryByLabelText('Draft')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(screen.getByText(UNSAVED_INPUT_LOST_MESSAGE)).toBeVisible());
    expect(document.querySelectorAll('[data-sonner-toaster]')).toHaveLength(1);
    expect(document.body).not.toHaveTextContent('unsaved private input');
  });
});
