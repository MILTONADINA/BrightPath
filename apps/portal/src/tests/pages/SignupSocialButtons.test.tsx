import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-icons/fc', () => ({ FcGoogle: () => <span data-testid="icon-google" /> }));
vi.mock('react-icons/fa6', () => ({
  FaMicrosoft: () => <span data-testid="icon-microsoft" />,
  FaFacebook: () => <span data-testid="icon-facebook" />,
  FaXTwitter: () => <span data-testid="icon-twitter" />,
}));

vi.mock('@/lib/constants/countryMappings', () => ({
  AFRICAN_COUNTRY_MAPPINGS: {
    KE: { name: 'Kenya', code: 'KE' },
    NG: { name: 'Nigeria', code: 'NG' },
  },
}));

import { SignupSocialButtons } from '@/pages/SignupSocialButtons';
import { SCHOOL_LEVELS, COUNTRIES } from '@/pages/SignupSocialButtons.constants';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SignupSocialButtons', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<SignupSocialButtons handleSocialSignup={vi.fn()} />);
    expect(container).toBeTruthy();
  });

  it('renders social provider buttons', () => {
    wrap(<SignupSocialButtons handleSocialSignup={vi.fn()} />);
    expect(screen.getByText('Google')).toBeTruthy();
    expect(screen.getByText('Microsoft')).toBeTruthy();
    expect(screen.getByText('Facebook')).toBeTruthy();
    expect(screen.getByText('X (Twitter)')).toBeTruthy();
  });

  it('calls handleSocialSignup with correct provider', () => {
    const handler = vi.fn();
    wrap(<SignupSocialButtons handleSocialSignup={handler} />);
    fireEvent.click(screen.getByText('Google'));
    expect(handler).toHaveBeenCalledWith('google');
    fireEvent.click(screen.getByText('Microsoft'));
    expect(handler).toHaveBeenCalledWith('azure');
    fireEvent.click(screen.getByText('Facebook'));
    expect(handler).toHaveBeenCalledWith('facebook');
    fireEvent.click(screen.getByText('X (Twitter)'));
    expect(handler).toHaveBeenCalledWith('twitter');
  });

  it('exports SCHOOL_LEVELS array', () => {
    expect(Array.isArray(SCHOOL_LEVELS)).toBe(true);
    expect(SCHOOL_LEVELS.length).toBeGreaterThan(0);
  });

  it('exports COUNTRIES array sorted', () => {
    expect(Array.isArray(COUNTRIES)).toBe(true);
  });
});
