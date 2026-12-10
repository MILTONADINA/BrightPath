import { render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';

const shell = vi.hoisted(() => ({
  Provider: ({ children }: { children: unknown }) => children,
}));

vi.mock('@tanstack/react-query', () => ({ QueryClientProvider: shell.Provider }));
vi.mock('react-redux', () => ({ Provider: shell.Provider }));
vi.mock('@mui/material/CssBaseline', () => ({ default: () => null }));
vi.mock('@/contexts/AuthContext', () => ({ AuthProvider: shell.Provider }));
vi.mock('@/components/DirectionProvider', () => ({ DirectionProvider: shell.Provider }));
vi.mock('@/components/shared/ErrorBoundary', () => ({ ErrorBoundary: shell.Provider }));
vi.mock('@/components/theme-provider', () => ({ ThemeProvider: shell.Provider }));
vi.mock('@/components/ui/tooltip', () => ({ TooltipProvider: shell.Provider }));
vi.mock('@/components/onboarding/TourProvider', () => ({ TourProvider: shell.Provider }));
vi.mock('@/components/AppWrapper', () => ({ AppWrapper: shell.Provider }));
// Shell children added after this test was written (PortalPrincipalBoundary in
// commit 26e5417eb1, CohortExportRequestHost in commit 82acdfbbab) read React
// Query context. Stub them like every other shell child here: this suite asserts
// only that both notification transports mount in their production shells.
vi.mock('@/layouts/PortalPrincipalBoundary', () => ({ PortalPrincipalBoundary: shell.Provider }));
vi.mock('@/components/exports/CohortExportRequestHost', () => ({
  CohortExportRequestHost: () => null,
}));
vi.mock('@/routes', () => ({ AppRoutes: () => null }));
vi.mock('@/components/accessibility/SkipToContent', () => ({ SkipToContent: () => null }));
vi.mock('@/components/pwa/PWAInstallPrompt', () => ({ PWAInstallPrompt: () => null }));
vi.mock('@/components/pwa/UpdateNotification', () => ({ UpdateNotification: () => null }));
vi.mock('@/components/pwa/SplashScreen', () => ({ SplashScreen: () => null }));
vi.mock('@/components/offline/OfflineRetirementBanner', () => ({
  OfflineRetirementBanner: () => null,
}));
vi.mock('@/components/common/RealtimeToast', () => ({ RealtimeToast: () => null }));
vi.mock('@/components/ui/toaster', () => ({
  Toaster: () => <div data-testid="legacy-toaster" />,
}));
vi.mock('@/components/ui/sonner', () => ({
  Toaster: () => <div data-testid="sonner-toaster" />,
}));
vi.mock('@/lib/queryClient', () => ({ queryClient: {} }));
vi.mock('@/store', () => ({ store: {} }));
vi.mock('@/lib/env/validate-authenticated', () => ({
  validateAuthenticatedEnvironment: vi.fn(),
}));

vi.mock('@/pages/Index', () => ({ default: () => null }));

import App from '@/App';

beforeAll(() => {
  Object.defineProperty(window, 'location', {
    configurable: true,
    get: () => new URL(document.URL),
  });
});

describe('AuthenticatedApplication notifications', () => {
  it('mounts both notification transports used by production callers', async () => {
    window.history.replaceState(null, '', '/portal');
    render(<App />);

    expect(await screen.findByTestId('legacy-toaster', {}, { timeout: 10000 })).toBeInTheDocument();
    expect(screen.getByTestId('sonner-toaster')).toBeInTheDocument();
  });
});
