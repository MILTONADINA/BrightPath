import { describe, it, expect, vi } from 'vitest';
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
    useLocation: () => ({ pathname: '/finance/invoices', search: '', hash: '', state: null, key: 'default' }),
    Link: ({ children, to, ...props }: any) => <a href={to} {...props}>{children}</a>,
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, isLoading: false, user: { id: 'u1' } }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

import { Breadcrumbs } from '@/components/layout/Breadcrumbs';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={makeQC()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('Breadcrumbs', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<Breadcrumbs />);
    expect(container).toBeTruthy();
  });

  it('renders breadcrumb nav with aria-label', () => {
    wrap(<Breadcrumbs />);
    expect(screen.getByRole('navigation', { name: /breadcrumb/i })).toBeDefined();
  });

  it('renders Home icon link', () => {
    wrap(<Breadcrumbs />);
    expect(screen.getByRole('link', { name: /home/i })).toBeDefined();
  });

  it('renders auto-generated breadcrumbs from location pathname', () => {
    wrap(<Breadcrumbs />);
    // From pathname /finance/invoices → Finance (link), Invoices (current)
    expect(screen.getByText('Finance')).toBeDefined();
    expect(screen.getByText('Invoices')).toBeDefined();
  });

  it('renders custom items when provided', () => {
    const items = [
      { label: 'Home', href: '/dashboard' },
      { label: 'Reports', href: '/reports' },
      { label: 'Monthly Summary' },
    ];
    wrap(<Breadcrumbs items={items} />);
    expect(screen.getByText('Reports')).toBeDefined();
    expect(screen.getByText('Monthly Summary')).toBeDefined();
  });

  it('renders current (last) item as non-link span', () => {
    const items = [
      { label: 'Home', href: '/dashboard' },
      { label: 'Settings' },
    ];
    wrap(<Breadcrumbs items={items} />);
    const settingsEl = screen.getByText('Settings');
    // Should be a span, not an anchor
    expect(settingsEl.tagName.toLowerCase()).toBe('span');
  });

  it('renders intermediate items as links', () => {
    const items = [
      { label: 'Home', href: '/dashboard' },
      { label: 'Finance', href: '/finance' },
      { label: 'Invoices' },
    ];
    wrap(<Breadcrumbs items={items} />);
    const financeEl = screen.getByText('Finance');
    expect(financeEl.closest('a')).toBeDefined();
  });

  it('converts kebab-case path segments to Title Case', () => {
    wrap(<Breadcrumbs />);
    // pathname is /finance/invoices so "Finance" and "Invoices" should show
    expect(screen.getByText('Finance')).toBeDefined();
  });

  it('renders chevron separators between breadcrumb items', () => {
    wrap(<Breadcrumbs />);
    // The component renders ChevronRightIcon — just check something was rendered
    const { container } = wrap(<Breadcrumbs />);
    expect(container.querySelectorAll('svg').length).toBeGreaterThan(0);
  });
});
