/**
 * Tests for SocialLoginButtons component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import React from 'react';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// Mock Supabase client
const mockSignInWithOAuth = vi.fn().mockResolvedValue({ error: null });
const mockSignOut = vi.fn().mockResolvedValue({});

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      signInWithOAuth: (...args: unknown[]) => mockSignInWithOAuth(...args),
      signOut: () => mockSignOut(),
    },
  },
}));

// Mock useToast
const mockToast = vi.fn();
vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: mockToast }),
}));

// Mock react-icons
vi.mock('react-icons/fc', () => ({
  FcGoogle: () => React.createElement('span', { 'data-testid': 'google-icon' }),
}));
vi.mock('react-icons/fa6', () => ({
  FaMicrosoft: () => React.createElement('span', { 'data-testid': 'ms-icon' }),
  FaFacebook: () => React.createElement('span', { 'data-testid': 'fb-icon' }),
  FaXTwitter: () => React.createElement('span', { 'data-testid': 'x-icon' }),
}));

import { SocialLoginButtons } from '@/components/auth/SocialLoginButtons';

function renderWithProviders(ui: React.ReactElement) {
  return render(
    React.createElement(MuiThemeProvider, { theme: lightTheme }, ui)
  );
}

describe('SocialLoginButtons', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('VITE_OAUTH_PROVIDERS', 'google,azure,facebook,twitter');
    mockSignInWithOAuth.mockResolvedValue({ error: null });
    mockSignOut.mockResolvedValue({ error: null });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    cleanup();
  });

  it('renders all four social login buttons', () => {
    renderWithProviders(
      React.createElement(SocialLoginButtons, { user: null })
    );

    expect(screen.getByLabelText('Sign in with Google')).toBeInTheDocument();
    expect(screen.getByLabelText('Sign in with Microsoft')).toBeInTheDocument();
    expect(screen.getByLabelText('Sign in with Facebook')).toBeInTheDocument();
    expect(screen.getByLabelText('Sign in with X (Twitter)')).toBeInTheDocument();
  });

  it('renders divider text', () => {
    renderWithProviders(
      React.createElement(SocialLoginButtons, { user: null })
    );

    expect(screen.getByText('Or continue with email')).toBeInTheDocument();
  });

  it('calls signInWithOAuth with google provider on click', async () => {
    renderWithProviders(
      React.createElement(SocialLoginButtons, { user: null })
    );

    fireEvent.click(screen.getByLabelText('Sign in with Google'));

    expect(mockSignInWithOAuth).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: 'google',
      })
    );
  });

  it('calls signInWithOAuth with azure provider on Microsoft click', async () => {
    renderWithProviders(
      React.createElement(SocialLoginButtons, { user: null })
    );

    fireEvent.click(screen.getByLabelText('Sign in with Microsoft'));

    expect(mockSignInWithOAuth).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: 'azure',
      })
    );
  });

  it('calls signInWithOAuth with facebook provider on click', async () => {
    renderWithProviders(
      React.createElement(SocialLoginButtons, { user: null })
    );

    fireEvent.click(screen.getByLabelText('Sign in with Facebook'));

    expect(mockSignInWithOAuth).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: 'facebook',
      })
    );
  });

  it('calls signInWithOAuth with twitter provider on X click', async () => {
    renderWithProviders(
      React.createElement(SocialLoginButtons, { user: null })
    );

    fireEvent.click(screen.getByLabelText('Sign in with X (Twitter)'));

    expect(mockSignInWithOAuth).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: 'twitter',
      })
    );
  });

  it('signs out first when user is already logged in', async () => {
    const user = { id: 'user-1', email: 'test@test.com' } as never;

    renderWithProviders(
      React.createElement(SocialLoginButtons, { user })
    );

    fireEvent.click(screen.getByLabelText('Sign in with Google'));

    expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Already Logged In',
      })
    );
    expect(mockSignOut).toHaveBeenCalled();
  });

  it('shows error toast when OAuth fails', async () => {
    mockSignInWithOAuth.mockResolvedValue({
      error: new Error('OAuth failed'),
    });

    renderWithProviders(
      React.createElement(SocialLoginButtons, { user: null })
    );

    fireEvent.click(screen.getByLabelText('Sign in with Google'));

    // Wait for async operation
    await vi.waitFor(() => {
      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Sign-in unavailable',
          variant: 'destructive',
        })
      );
    });
  });

  it('does not start OAuth when the current session could not be signed out', async () => {
    mockSignOut.mockResolvedValue({ error: new Error('network unavailable') });
    const user = { id: 'user-1', email: 'test@test.com' } as never;
    renderWithProviders(React.createElement(SocialLoginButtons, { user }));

    fireEvent.click(screen.getByLabelText('Sign in with Google'));

    await vi.waitFor(() => expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Sign-in unavailable', variant: 'destructive' }),
    ));
    expect(mockSignInWithOAuth).not.toHaveBeenCalled();
  });
});
