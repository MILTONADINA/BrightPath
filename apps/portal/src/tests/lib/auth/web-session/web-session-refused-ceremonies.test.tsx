/**
 * INV-SEC-028 / INV-SEC-030: every ceremony a web session does NOT offer
 * (signup, OAuth, MFA enrolment changes, passkey registration, impersonation)
 * answers with ONE clear explanation instead of a blank screen, a failed request
 * or a raw provider error, and the screens that offered them in legacy mode are
 * unchanged there.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosError, type AxiosAdapter, type AxiosResponse } from 'axios';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  webSession: true,
  navigate: vi.fn(),
  signOut: vi.fn(),
  useMFASettings: vi.fn(),
  providers: ['google', 'azure'] as string[],
}));

vi.mock('@/lib/auth/web-session/mode', () => ({
  isBffWebSessionMode: () => mocks.webSession,
  WEB_SESSION_API_BASE: '/api/v1',
}));
vi.mock('react-router-dom', async () => ({
  ...(await vi.importActual<object>('react-router-dom')),
  useNavigate: () => mocks.navigate,
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 'teacher@school.example' }, signOut: mocks.signOut }),
}));
vi.mock('@/hooks/useMFASettings', () => ({ useMFASettings: () => mocks.useMFASettings() }));
vi.mock('@/hooks/useMFA', () => ({
  useMFA: () => ({ setupMFAAsync: vi.fn(), verifyMFAAsync: vi.fn(), removeMFAAsync: vi.fn(), isVerifying: false, isRemoving: false }),
}));
vi.mock('@/components/onboarding/steps/user/useIdentityPasskey', () => ({
  useIdentityPasskey: () => ({ setupPasskey: vi.fn(), isSettingUpPasskey: false, isPasskeySupported: true }),
}));
vi.mock('@/lib/auth/oauthProviders', () => ({
  getEnabledOAuthProviders: () => mocks.providers,
  OAUTH_PROVIDER_META: { google: { label: 'Google' }, azure: { label: 'Microsoft' } },
}));
vi.mock('@/lib/auth/supabase-client', () => ({ supabase: { auth: { signInWithOAuth: vi.fn(), signOut: vi.fn() } } }));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div>error</div> }));
vi.mock('@/components/shared/PageHeader', () => ({ PageHeader: ({ title }: { title: string }) => <h1>{title}</h1> }));

import { RefusedInWebSession } from '@/components/auth/RefusedInWebSession';
import { SocialLoginButtons } from '@/components/auth/SocialLoginButtons';
import { EmailVerificationGate } from '@/components/auth/EmailVerificationGate';
import { MFAStatusCard } from '@/components/settings/MFAStatusCard';
import MFASettingsPage from '@/pages/security/MFASettingsPage';
import { IdentityStep } from '@/components/onboarding/steps/user/IdentityStep';
import { CEREMONY_UNAVAILABLE_COPY } from '@/components/auth/ceremony-unavailable.copy';
import { isWebSessionRefusal, WebSessionRefusedError } from '@/lib/auth/web-session/refused';

const settings = (over: Record<string, unknown> = {}) => ({
  settings: { enabled: false, verified: false, method: undefined, ...over },
  isLoading: false,
  isError: false,
  isSuccess: true,
  error: null,
  refetch: vi.fn(),
  setupMFA: vi.fn(),
  enableMFA: vi.fn(),
  verifyMFA: vi.fn(),
  disableMFA: vi.fn(),
  isVerifying: false,
  isDisabling: false,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.webSession = true;
  mocks.providers = ['google', 'azure'];
  mocks.signOut.mockResolvedValue(undefined);
  mocks.useMFASettings.mockReturnValue(settings());
});

describe('screens whose only job is a refused ceremony', () => {
  it.each(['signup', 'oauth'] as const)('replaces a %s screen by the explanation and renders none of it', (ceremony) => {
    render(
      <MemoryRouter>
        <RefusedInWebSession ceremony={ceremony}>
          <div>the real screen</div>
        </RefusedInWebSession>
      </MemoryRouter>,
    );
    expect(screen.getByTestId('ceremony-unavailable')).toBeInTheDocument();
    expect(screen.getByText(CEREMONY_UNAVAILABLE_COPY[ceremony].title)).toBeInTheDocument();
    expect(screen.queryByText('the real screen')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back to sign in' }));
    expect(mocks.navigate).toHaveBeenCalledWith('/auth');
  });

  it('renders the screen untouched in legacy mode', () => {
    mocks.webSession = false;
    render(
      <MemoryRouter>
        <RefusedInWebSession ceremony="signup">
          <div>the real screen</div>
        </RefusedInWebSession>
      </MemoryRouter>,
    );
    expect(screen.getByText('the real screen')).toBeInTheDocument();
    expect(screen.queryByTestId('ceremony-unavailable')).not.toBeInTheDocument();
  });

  it('has fixed copy for every refused ceremony, naming no provider and no account', () => {
    for (const [name, copy] of Object.entries(CEREMONY_UNAVAILABLE_COPY)) {
      expect(copy.title.length, name).toBeGreaterThan(10);
      expect(copy.body.length, name).toBeGreaterThan(20);
      expect(`${copy.title} ${copy.body}`, name).not.toMatch(/supabase|gotrue|jwt|token/i);
    }
  });
});

describe('OAuth buttons', () => {
  it('are replaced by the explanation in a web session, so no button can only fail', () => {
    render(<SocialLoginButtons user={null} />);
    expect(screen.getByTestId('ceremony-unavailable-notice')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Sign in with/ })).not.toBeInTheDocument();
  });

  it('stay in legacy mode, and render nothing when no provider is configured', () => {
    mocks.webSession = false;
    const { unmount } = render(<SocialLoginButtons user={null} />);
    expect(screen.getByRole('button', { name: 'Sign in with Google' })).toBeInTheDocument();
    unmount();
    mocks.providers = [];
    const { container } = render(<SocialLoginButtons user={null} />);
    expect(container).toBeEmptyDOMElement();
    mocks.webSession = true;
    const { container: web } = render(<SocialLoginButtons user={null} />);
    expect(web).toBeEmptyDOMElement();
  });
});

describe('MFA enrolment changes', () => {
  it('cannot be started or removed from the settings page, which says why', () => {
    mocks.useMFASettings.mockReturnValue(settings());
    const { unmount } = render(<MFASettingsPage />);
    expect(screen.getByRole('button', { name: 'Setup TOTP' })).toBeDisabled();
    expect(screen.getByTestId('ceremony-unavailable-notice')).toHaveTextContent(CEREMONY_UNAVAILABLE_COPY.mfa.title);
    unmount();

    mocks.useMFASettings.mockReturnValue(settings({ enabled: true, verified: true, method: 'totp' }));
    render(<MFASettingsPage />);
    expect(screen.queryByRole('button', { name: 'Disable MFA' })).not.toBeInTheDocument();
    // Verifying the current session with an enrolled factor still works.
    expect(screen.getByRole('button', { name: 'Verify current session' })).toBeInTheDocument();
  });

  it('keeps setup and disable in legacy mode', () => {
    mocks.webSession = false;
    mocks.useMFASettings.mockReturnValue(settings({ enabled: true, verified: true, method: 'totp' }));
    render(<MFASettingsPage />);
    expect(screen.getByRole('button', { name: 'Disable MFA' })).toBeInTheDocument();
    expect(screen.queryByTestId('ceremony-unavailable-notice')).not.toBeInTheDocument();
  });

  it('says on the status card that changes are not available on the web', () => {
    render(
      <MemoryRouter>
        <MFAStatusCard />
      </MemoryRouter>,
    );
    expect(screen.getByText('Two-factor changes are not available on the web yet.')).toBeInTheDocument();
  });
});

describe('onboarding identity step', () => {
  it('explains both refused ceremonies and lets onboarding continue', () => {
    const onNext = vi.fn();
    render(<IdentityStep onNext={onNext} correlationId="corr-1" stepNumber={1} totalSteps={3} />);
    expect(screen.getAllByTestId('ceremony-unavailable-notice')).toHaveLength(2);
    expect(screen.queryByText('Password *')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(onNext).toHaveBeenCalledTimes(1);
  });
});

describe('email verification gate', () => {
  it('offers no verification mail in a web session and points to the recovery link', async () => {
    render(<EmailVerificationGate />);
    expect(screen.queryByRole('button', { name: /Resend Verification Email/ })).not.toBeInTheDocument();
    expect(screen.getByText(/Forgot password/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(window.location.assign).toHaveBeenCalledWith('/auth'));
    expect(mocks.signOut).toHaveBeenCalledTimes(1);
  });
});

describe('the shared API client', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  const refusal = (config: AxiosAdapter extends (c: infer C) => unknown ? C : never, code: string | null, status = 403) =>
    new AxiosError('refused', 'ERR_BAD_REQUEST', config, {}, {
      status,
      statusText: String(status),
      headers: {},
      config,
      data: { success: false, error: { code, message: 'x' } },
    } as AxiosResponse);

  it('recognises only the backend refusal code on a 403', () => {
    const config = {} as never;
    expect(isWebSessionRefusal(refusal(config, 'WEB_SESSION_CEREMONY_UNAVAILABLE'))).toBe(true);
    expect(isWebSessionRefusal(refusal(config, 'FORBIDDEN'))).toBe(false);
    expect(isWebSessionRefusal(refusal(config, 'WEB_SESSION_CEREMONY_UNAVAILABLE', 401))).toBe(false);
    expect(isWebSessionRefusal(refusal(config, null))).toBe(false);
    expect(isWebSessionRefusal(new Error('x'))).toBe(false);
    expect(isWebSessionRefusal(null)).toBe(false);
  });

  it('turns the refusal into one typed error with fixed copy', async () => {
    vi.doUnmock('@/lib/auth/web-session/mode');
    vi.stubEnv('VITE_ENABLE_BFF_WEB_SESSION', 'true');
    vi.resetModules();
    vi.doMock('@/lib/auth/web-session/store', () => ({
      getWebSessionStore: () => ({
        getCsrfToken: async () => 'C'.repeat(43),
        reloadCsrfToken: async () => 'D'.repeat(43),
        refresh: async () => true,
      }),
    }));
    vi.doMock('sonner', () => ({ toast: { error: vi.fn() } }));
    const { backendApi } = await import('@/lib/api/backend-api-client');
    const { WebSessionRefusedError: FreshError } = await import('@/lib/auth/web-session/refused');
    backendApi.defaults.adapter = (async (config) => {
      throw refusal(config, 'WEB_SESSION_CEREMONY_UNAVAILABLE');
    }) as AxiosAdapter;
    const error = await backendApi.post('/auth/impersonation/start', {}).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(FreshError);
    expect((error as Error).message).toBe(new WebSessionRefusedError().message);
    expect((error as Error).message).not.toMatch(/status code|403/);
  });
});
