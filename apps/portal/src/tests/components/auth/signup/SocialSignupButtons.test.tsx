import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-icons/fc', () => ({ FcGoogle: () => <svg data-testid="google-icon" /> }));
vi.mock('react-icons/fa6', () => ({
  FaMicrosoft: () => <svg data-testid="microsoft-icon" />,
  FaFacebook: () => <svg data-testid="facebook-icon" />,
  FaXTwitter: () => <svg data-testid="twitter-icon" />,
}));

vi.mock('@mui/utils', () => ({ visuallyHidden: { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden' } }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, 'aria-label': ariaLabel, type, ...props }: any) => (
    <button onClick={onClick} aria-label={ariaLabel} type={type || 'button'} {...props}>
      {children}
    </button>
  ),
}));

import { SocialSignupButtons } from '@/components/auth/signup/SocialSignupButtons';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SocialSignupButtons', () => {
  beforeEach(() => { vi.stubEnv('VITE_OAUTH_PROVIDERS', 'google,azure,facebook,twitter'); });
  afterEach(() => { vi.unstubAllEnvs(); });
  it('renders without crashing', () => {
    const { container } = wrap(
      <SocialSignupButtons onSocialSignup={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('renders Google signup button', () => {
    const { getByText } = wrap(
      <SocialSignupButtons onSocialSignup={vi.fn()} />
    );
    expect(getByText('Google')).toBeTruthy();
  });

  it('renders Microsoft signup button', () => {
    const { getByText } = wrap(
      <SocialSignupButtons onSocialSignup={vi.fn()} />
    );
    expect(getByText('Microsoft')).toBeTruthy();
  });

  it('renders Facebook signup button with aria-label', () => {
    const { getByLabelText } = wrap(
      <SocialSignupButtons onSocialSignup={vi.fn()} />
    );
    expect(getByLabelText('Sign up with Facebook')).toBeTruthy();
  });

  it('renders Twitter signup button with aria-label', () => {
    const { getByLabelText } = wrap(
      <SocialSignupButtons onSocialSignup={vi.fn()} />
    );
    expect(getByLabelText('Sign up with X (Twitter)')).toBeTruthy();
  });

  it('calls onSocialSignup with "google" when Google button is clicked', () => {
    const onSocialSignup = vi.fn();
    const { getByText } = wrap(
      <SocialSignupButtons onSocialSignup={onSocialSignup} />
    );
    fireEvent.click(getByText('Google'));
    expect(onSocialSignup).toHaveBeenCalledWith('google');
  });

  it('calls onSocialSignup with "azure" when Microsoft button is clicked', () => {
    const onSocialSignup = vi.fn();
    const { getByText } = wrap(
      <SocialSignupButtons onSocialSignup={onSocialSignup} />
    );
    fireEvent.click(getByText('Microsoft'));
    expect(onSocialSignup).toHaveBeenCalledWith('azure');
  });

  it('calls onSocialSignup with "facebook" when Facebook button is clicked', () => {
    const onSocialSignup = vi.fn();
    const { getByLabelText } = wrap(
      <SocialSignupButtons onSocialSignup={onSocialSignup} />
    );
    fireEvent.click(getByLabelText('Sign up with Facebook'));
    expect(onSocialSignup).toHaveBeenCalledWith('facebook');
  });

  it('calls onSocialSignup with "twitter" when Twitter button is clicked', () => {
    const onSocialSignup = vi.fn();
    const { getByLabelText } = wrap(
      <SocialSignupButtons onSocialSignup={onSocialSignup} />
    );
    fireEvent.click(getByLabelText('Sign up with X (Twitter)'));
    expect(onSocialSignup).toHaveBeenCalledWith('twitter');
  });

  it('renders Google icon', () => {
    const { getByTestId } = wrap(
      <SocialSignupButtons onSocialSignup={vi.fn()} />
    );
    expect(getByTestId('google-icon')).toBeTruthy();
  });

  it('renders Microsoft icon', () => {
    const { getByTestId } = wrap(
      <SocialSignupButtons onSocialSignup={vi.fn()} />
    );
    expect(getByTestId('microsoft-icon')).toBeTruthy();
  });

  it('renders 4 buttons total', () => {
    const { container } = wrap(
      <SocialSignupButtons onSocialSignup={vi.fn()} />
    );
    const buttons = container.querySelectorAll('button');
    expect(buttons.length).toBe(4);
  });
});
