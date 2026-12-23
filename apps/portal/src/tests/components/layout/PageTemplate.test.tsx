import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useParams: () => ({}),
    useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }),
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, isLoading: false, user: { id: 'u1' } }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant, size, ...props }: any) => (
    <button onClick={onClick} data-variant={variant} data-size={size} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: ({ ...props }: any) => <hr data-testid="separator" {...props} />,
}));

const mockNavigate = vi.fn();

import { PageTemplate, TabbedPageTemplate, ListPageTemplate, DashboardPageTemplate } from '@/components/layout/PageTemplate';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={makeQC()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PageTemplate', () => {
  it('renders the title as the page h1 followed by its children', () => {
    wrap(
      <PageTemplate title="Test Page"><div>Content</div></PageTemplate>
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Test Page' })).toBeInTheDocument();
    expect(screen.getByText('Content')).toBeInTheDocument();
  });

  it('renders the page title', () => {
    wrap(<PageTemplate title="Finance Dashboard"><div>Content</div></PageTemplate>);
    expect(screen.getByText('Finance Dashboard')).toBeDefined();
  });

  it('renders description when provided', () => {
    wrap(<PageTemplate title="Reports" description="Monthly financial reports"><div /></PageTemplate>);
    expect(screen.getByText('Monthly financial reports')).toBeDefined();
  });

  it('does not render description when not provided', () => {
    wrap(<PageTemplate title="Reports"><div /></PageTemplate>);
    expect(screen.queryByText('Monthly financial reports')).toBeNull();
  });

  it('renders children content', () => {
    wrap(<PageTemplate title="Test"><div data-testid="page-content">My Content</div></PageTemplate>);
    expect(screen.getByTestId('page-content')).toBeDefined();
  });

  it('renders actions area when actions provided', () => {
    wrap(
      <PageTemplate title="Test" actions={<button data-testid="action-btn">Add New</button>}>
        <div />
      </PageTemplate>
    );
    expect(screen.getByTestId('action-btn')).toBeDefined();
  });

  it('renders separator', () => {
    wrap(<PageTemplate title="Test"><div /></PageTemplate>);
    expect(screen.getByTestId('separator')).toBeDefined();
  });

  it('renders back button when showBack=true', () => {
    wrap(<PageTemplate title="Test" showBack><div /></PageTemplate>);
    expect(screen.getByLabelText('Go back')).toBeDefined();
  });

  it('does not render back button when showBack=false (default)', () => {
    wrap(<PageTemplate title="Test"><div /></PageTemplate>);
    expect(screen.queryByLabelText('Go back')).toBeNull();
  });

  it('navigates to backUrl when back button clicked with backUrl', () => {
    wrap(<PageTemplate title="Test" showBack backUrl="/finance"><div /></PageTemplate>);
    fireEvent.click(screen.getByLabelText('Go back'));
    expect(mockNavigate).toHaveBeenCalledWith('/finance');
  });

  it('navigates to -1 when back button clicked without backUrl', () => {
    wrap(<PageTemplate title="Test" showBack><div /></PageTemplate>);
    fireEvent.click(screen.getByLabelText('Go back'));
    expect(mockNavigate).toHaveBeenCalledWith(-1);
  });

  it('renders breadcrumbs when provided', () => {
    const breadcrumbs = [
      { label: 'Dashboard', url: '/dashboard' },
      { label: 'Settings' },
    ];
    wrap(<PageTemplate title="Test" breadcrumbs={breadcrumbs}><div /></PageTemplate>);
    expect(screen.getByText('Dashboard')).toBeDefined();
    expect(screen.getByText('Settings')).toBeDefined();
  });

  it('does not render breadcrumbs nav when not provided', () => {
    wrap(<PageTemplate title="Test"><div /></PageTemplate>);
    expect(screen.queryByRole('navigation', { name: /breadcrumb/i })).toBeNull();
  });
});

describe('TabbedPageTemplate', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <TabbedPageTemplate title="Tabs Page" tabs={<div data-testid="tabs">Tabs</div>} />
    );
    expect(container).toBeTruthy();
  });

  it('renders the title', () => {
    wrap(<TabbedPageTemplate title="Student Records" tabs={<div />} />);
    expect(screen.getByText('Student Records')).toBeDefined();
  });

  it('renders the tabs content', () => {
    wrap(<TabbedPageTemplate title="Test" tabs={<div data-testid="tabs-content">TabContent</div>} />);
    expect(screen.getByTestId('tabs-content')).toBeDefined();
  });
});

describe('ListPageTemplate', () => {
  it('renders its title as the page h1 and the list body', () => {
    wrap(
      <ListPageTemplate title="List Page"><div>List</div></ListPageTemplate>
    );
    expect(screen.getByRole('heading', { level: 1, name: 'List Page' })).toBeInTheDocument();
    expect(screen.getByText('List')).toBeInTheDocument();
  });

  it('renders filters when provided', () => {
    wrap(
      <ListPageTemplate title="Students" filters={<div data-testid="filter-bar">Filters</div>}>
        <div />
      </ListPageTemplate>
    );
    expect(screen.getByTestId('filter-bar')).toBeDefined();
  });

  it('renders children', () => {
    wrap(
      <ListPageTemplate title="Students">
        <div data-testid="list-content">Student List</div>
      </ListPageTemplate>
    );
    expect(screen.getByTestId('list-content')).toBeDefined();
  });
});

describe('DashboardPageTemplate', () => {
  it('renders its title as the page h1', () => {
    wrap(<DashboardPageTemplate title="Dashboard" />);
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument();
  });

  it('renders stats when provided', () => {
    wrap(
      <DashboardPageTemplate title="Dashboard" stats={<div data-testid="stats">Stats</div>} />
    );
    expect(screen.getByTestId('stats')).toBeDefined();
  });

  it('renders charts when provided', () => {
    wrap(
      <DashboardPageTemplate title="Dashboard" charts={<div data-testid="charts">Charts</div>} />
    );
    expect(screen.getByTestId('charts')).toBeDefined();
  });

  it('renders tables when provided', () => {
    wrap(
      <DashboardPageTemplate title="Dashboard" tables={<div data-testid="tables">Tables</div>} />
    );
    expect(screen.getByTestId('tables')).toBeDefined();
  });
});
