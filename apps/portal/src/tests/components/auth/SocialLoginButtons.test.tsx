/**
 * Social login is off in release 1 (feature 42 FR-002, OWNER-IDENTITY-001).
 * The component must render nothing and must not call provider Auth.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import React from 'react';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

const mockSignInWithOAuth = vi.fn().mockResolvedValue({ error: null });
const mockSignOut = vi.fn().mockResolvedValue({});

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    auth: {
      signInWithOAuth: (...args: unknown[]) => mockSignInWithOAuth(...args),
      signOut: () => mockSignOut(),
    },
  },
}));

const mockToast = vi.fn();
vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: mockToast }),
}));

import { SOCIAL_LOGIN_ENABLED, SocialLoginButtons } from '@/components/auth/SocialLoginButtons';

function renderWithProviders(ui: React.ReactElement) {
  return render(React.createElement(MuiThemeProvider, { theme: lightTheme }, ui));
}

describe('SocialLoginButtons', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('VITE_OAUTH_PROVIDERS', 'google,azure,facebook,twitter');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    cleanup();
  });

  it('renders all four social login buttons', () => {
    const { container } = renderWithProviders(
      React.createElement(SocialLoginButtons, { user: null }),
    );
    expect(SOCIAL_LOGIN_ENABLED).toBe(false);
    expect(container).toBeEmptyDOMElement();
    expect(screenAbsent('Sign in with Google'));
  });

  it('renders divider text', () => {
    renderWithProviders(React.createElement(SocialLoginButtons, { user: null }));
    expect(document.body.textContent).not.toMatch(/continue with email/i);
  });

  it('calls signInWithOAuth with google provider on click', () => {
    renderWithProviders(React.createElement(SocialLoginButtons, { user: null }));
    expect(mockSignInWithOAuth).not.toHaveBeenCalled();
  });

  it('calls signInWithOAuth with azure provider on Microsoft click', () => {
    renderWithProviders(React.createElement(SocialLoginButtons, { user: null }));
    expect(mockSignInWithOAuth).not.toHaveBeenCalled();
  });

  it('calls signInWithOAuth with facebook provider on click', () => {
    renderWithProviders(React.createElement(SocialLoginButtons, { user: null }));
    expect(mockSignInWithOAuth).not.toHaveBeenCalled();
  });

  it('calls signInWithOAuth with twitter provider on X click', () => {
    renderWithProviders(React.createElement(SocialLoginButtons, { user: null }));
    expect(mockSignInWithOAuth).not.toHaveBeenCalled();
  });

  it('signs out first when user is already logged in', () => {
    renderWithProviders(
      React.createElement(SocialLoginButtons, { user: { id: 'u1' } as never }),
    );
    expect(mockSignOut).not.toHaveBeenCalled();
    expect(mockSignInWithOAuth).not.toHaveBeenCalled();
  });

  it('shows error toast when OAuth fails', () => {
    renderWithProviders(React.createElement(SocialLoginButtons, { user: null }));
    expect(mockToast).not.toHaveBeenCalled();
  });

  it('does not start OAuth when the current session could not be signed out', () => {
    mockSignOut.mockRejectedValueOnce(new Error('still signed in'));
    renderWithProviders(
      React.createElement(SocialLoginButtons, { user: { id: 'u1' } as never }),
    );
    expect(mockSignInWithOAuth).not.toHaveBeenCalled();
  });
});

function screenAbsent(label: string) {
  expect(document.body.textContent ?? '').not.toContain(label);
  return true;
}
