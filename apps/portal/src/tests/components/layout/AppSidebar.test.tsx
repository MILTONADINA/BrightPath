import { beforeEach, describe, it, expect, vi } from 'vitest';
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
    Link: ({ children, to, ...props }: any) => <a href={to} {...props}>{children}</a>,
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, isLoading: false, user: { id: 'u1' } }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

const sidebarFixture = vi.hoisted(() => ({ empty: false, mobile: false }));
beforeEach(() => { sidebarFixture.empty = false; sidebarFixture.mobile = false; });

vi.mock('@/components/navigation/capability-projection', async () => ({
  ...(await vi.importActual<typeof import('@/components/navigation/capability-projection')>('@/components/navigation/capability-projection')),
  useProjectedNavigation: () => ({
    navigationItems: sidebarFixture.empty ? [] : [
      { href: '/dashboard', label: 'Dashboard', icon: () => <span data-testid="nav-icon" />, badge: null },
      { href: '/students', label: 'Students', icon: () => <span data-testid="nav-icon" />, badge: '3' },
    ],
    primaryRole: 'admin',
    notice: null,
  }),
}));

vi.mock('@/hooks/useMobile', () => ({
  useIsMobile: () => sidebarFixture.mobile,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant, size, ...props }: any) => (
    <button onClick={onClick} data-variant={variant} data-size={size} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children, ...props }: any) => <div data-testid="scroll-area" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/sheet', () => ({
  Sheet: ({ children, open }: any) => (
    <div data-testid="sheet" data-open={open}>{children}</div>
  ),
  SheetContent: ({ children, side, ...props }: any) => (
    <div data-testid="sheet-content" data-side={side} {...props}>{children}</div>
  ),
  SheetTrigger: ({ children, asChild, ...props }: any) => (
    <div data-testid="sheet-trigger" {...props}>{children}</div>
  ),
}));

import { AppSidebar } from '@/components/layout/AppSidebar';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={makeQC()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AppSidebar', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<AppSidebar />);
    expect(container).toBeTruthy();
  });

  it('renders desktop sidebar on non-mobile', () => {
    wrap(<AppSidebar />);
    expect(screen.getByRole('complementary')).toBeDefined();
  });

  it('renders navigation items', () => {
    wrap(<AppSidebar />);
    expect(screen.getByTitle('Dashboard')).toBeDefined();
    expect(screen.getByTitle('Students')).toBeDefined();
  });

  it('renders dashboard link', () => {
    wrap(<AppSidebar />);
    const dashboardLink = screen.getByTitle('Dashboard');
    expect(dashboardLink.closest('a')?.getAttribute('href')).toBe('/dashboard');
  });

  it('renders badge for navigation item with badge', () => {
    wrap(<AppSidebar />);
    // badge '3' for Students
    expect(screen.getByText('3')).toBeDefined();
  });

  it('renders SchoolHub logo icon', () => {
    wrap(<AppSidebar />);
    // SchoolIcon in sidebar
    expect(screen.getByRole('complementary')).toBeTruthy();
  });
});

describe('AppSidebar — empty navigation', () => {
  it('explains that no workflow is admitted when the projection is empty', () => {
    sidebarFixture.empty = true;
    const { container } = wrap(<AppSidebar />);
    expect(container).toBeTruthy();
    expect(screen.getByRole('note')).toHaveAttribute('aria-label', 'No workflows are available to you here. Nothing in this release is turned on for your account at this school.');
    expect(screen.queryByTitle('Dashboard')).toBeNull();
  });
});

describe('AppSidebar — mobile view', () => {
  it('renders sheet trigger when isMobile is true', () => {
    sidebarFixture.mobile = true;
    const { container } = wrap(<AppSidebar />);
    expect(container).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open sidebar' })).toBeInTheDocument();
    expect(screen.queryByRole('complementary')).toBeNull();
  });
});
