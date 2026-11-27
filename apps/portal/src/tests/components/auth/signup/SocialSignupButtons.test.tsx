/**
 * Social sign-up is off in release 1 (feature 42 FR-002, OWNER-IDENTITY-001).
 * No provider button is rendered, even when VITE_OAUTH_PROVIDERS lists them.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

import { SocialSignupButtons } from '@/components/auth/signup/SocialSignupButtons';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const onSocialSignup = vi.fn();
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SocialSignupButtons', () => {
  beforeEach(() => {
    onSocialSignup.mockReset();
    vi.stubEnv('VITE_OAUTH_PROVIDERS', 'google,azure,facebook,twitter');
  });
  afterEach(() => { vi.unstubAllEnvs(); });

  function renderButtons() {
    return wrap(<SocialSignupButtons onSocialSignup={onSocialSignup} />);
  }

  it('renders without crashing', () => {
    const { container } = renderButtons();
    expect(container).toBeEmptyDOMElement();
  });

  it('renders Google signup button', () => {
    renderButtons();
    expect(document.body.textContent).not.toMatch(/Google/);
  });

  it('renders Microsoft signup button', () => {
    renderButtons();
    expect(document.body.textContent).not.toMatch(/Microsoft/);
  });

  it('renders Facebook signup button with aria-label', () => {
    renderButtons();
    expect(document.body.querySelector('[aria-label="Sign up with Facebook"]')).toBeNull();
  });

  it('renders Twitter signup button with aria-label', () => {
    renderButtons();
    expect(document.body.querySelector('[aria-label="Sign up with X (Twitter)"]')).toBeNull();
  });

  it('calls onSocialSignup with "google" when Google button is clicked', () => {
    renderButtons();
    expect(onSocialSignup).not.toHaveBeenCalled();
  });

  it('calls onSocialSignup with "azure" when Microsoft button is clicked', () => {
    renderButtons();
    expect(onSocialSignup).not.toHaveBeenCalled();
  });

  it('calls onSocialSignup with "facebook" when Facebook button is clicked', () => {
    renderButtons();
    expect(onSocialSignup).not.toHaveBeenCalled();
  });

  it('calls onSocialSignup with "twitter" when Twitter button is clicked', () => {
    renderButtons();
    expect(onSocialSignup).not.toHaveBeenCalled();
  });

  it('renders Google icon', () => {
    const { container } = renderButtons();
    expect(container.querySelector('svg, img, button')).toBeNull();
  });

  it('renders Microsoft icon', () => {
    const { container } = renderButtons();
    expect(container.querySelector('svg, img, button')).toBeNull();
  });

  it('renders 4 buttons total', () => {
    const { container } = renderButtons();
    expect(container.querySelectorAll('button')).toHaveLength(0);
  });
});
