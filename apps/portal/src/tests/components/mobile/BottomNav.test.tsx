import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
    useLocation: () => ({ pathname: '/dashboard', search: '', hash: '', state: null, key: 'default' }),
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
    hasAnyRole: () => true,
    isLoading: false,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useCapabilities', () => ({
  useCapabilities: () => ({ canAccessRoute: () => true }),
}));

import { BottomNav, MobileNavSpacer } from '@/components/mobile/BottomNav';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('BottomNav', () => {
  let originalInnerWidth: number;

  beforeEach(() => {
    // Store original and set to mobile width so BottomNav renders (not returns null)
    originalInnerWidth = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 375 });
  });

  afterEach(() => {
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: originalInnerWidth });
  });
  it('renders without crashing', () => {
    const { container } = wrap(<BottomNav />);
    expect(container).toBeTruthy();
  });

  it('renders nav with aria-label', () => {
    wrap(<BottomNav />);
    expect(screen.getByRole('navigation')).toBeTruthy();
  });

  it('has correct aria-label', () => {
    wrap(<BottomNav />);
    const nav = screen.getByRole('navigation');
    expect(nav.getAttribute('aria-label')).toBe('Mobile bottom navigation');
  });

  it('renders Home nav item', () => {
    wrap(<BottomNav />);
    expect(screen.getByText('Home')).toBeTruthy();
  });

  it('renders Settings nav item', () => {
    wrap(<BottomNav />);
    expect(screen.getByText('Settings')).toBeTruthy();
  });

  it('renders nav buttons', () => {
    wrap(<BottomNav />);
    const buttons = screen.getAllByRole('button');
    expect(buttons.length).toBeGreaterThan(0);
  });

  it('active path button has aria-current=page', () => {
    wrap(<BottomNav />);
    const homeBtn = screen.getByLabelText('Home');
    expect(homeBtn.getAttribute('aria-current')).toBe('page');
  });

  it('non-active button does not have aria-current', () => {
    wrap(<BottomNav />);
    const settingsBtn = screen.getByLabelText('Settings');
    expect(settingsBtn.getAttribute('aria-current')).toBeNull();
  });

  it('renders Students nav item for admin', () => {
    wrap(<BottomNav />);
    expect(screen.getByText('Students')).toBeTruthy();
  });

  it('renders Grades nav item for admin', () => {
    wrap(<BottomNav />);
    expect(screen.getByText('Grades')).toBeTruthy();
  });

  it('renders Reports nav item for admin', () => {
    wrap(<BottomNav />);
    expect(screen.getByText('Reports')).toBeTruthy();
  });

  it('MobileNavSpacer renders without crashing', () => {
    const { container } = wrap(<MobileNavSpacer />);
    expect(container).toBeTruthy();
  });

  it('MobileNavSpacer has aria-hidden', () => {
    const { container } = wrap(<MobileNavSpacer />);
    const el = container.querySelector('[aria-hidden="true"]');
    expect(el).toBeTruthy();
  });

  it('renders all 5 nav items for admin', () => {
    wrap(<BottomNav />);
    const buttons = screen.getAllByRole('button');
    expect(buttons.length).toBe(5);
  });
});
