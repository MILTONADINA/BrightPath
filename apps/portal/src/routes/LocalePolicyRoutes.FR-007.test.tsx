/**
 * FR-007 (BP-GLOBAL-AC-008/009): every feature 24 screen is mounted at its
 * route, behind the same rbacRoute gating as the other settings routes, and
 * each screen exposes a named main landmark and a level-one heading.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Outlet, useRoutes } from 'react-router-dom';
import type { ReactNode } from 'react';

const ORG = '70000000-0000-4000-8000-000000000024';
const mockGet = vi.fn();
const rbacPaths: string[] = [];

vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args), post: vi.fn() },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG }),
}));
vi.mock('@/components/layout/RoleBasedLayout', () => ({
  RoleBasedLayout: () => <Outlet />,
}));
vi.mock('@/components/RBACRoute', () => ({
  RBACRoute: ({ children, path }: { children: ReactNode; path: string }) => {
    rbacPaths.push(path);
    return <>{children}</>;
  },
}));

import { LOCALE_POLICY_PATHS, localePolicyRoutes } from './locale-policy.routes';

const EMPTY_PAGE = { data: [], meta: { nextCursor: null, complete: true } };
const VIEW = {
  organization_id: ORG,
  institution_type: 'primary_school',
  jurisdiction: {
    status: 'not_configured',
    country_code: null,
    matrix_version: null,
    rights_deadline_policy_ref: null,
    retention_policy_ref: null,
  },
  variants: [],
  variants_truncated: false,
};

function Routes() {
  return useRoutes(localePolicyRoutes);
}

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={[path]}>
      <QueryClientProvider client={client}>
        <Routes />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

const CASES: Array<[string, string]> = [
  [LOCALE_POLICY_PATHS.root, 'Locale and jurisdiction'],
  [LOCALE_POLICY_PATHS.levels, 'Level structure'],
  [LOCALE_POLICY_PATHS.variants, 'School schema variants'],
  [LOCALE_POLICY_PATHS.subjects, 'Subjects'],
  [LOCALE_POLICY_PATHS.privacyRights, 'Privacy requests'],
  [LOCALE_POLICY_PATHS.safeguarding, 'Safeguarding'],
  [LOCALE_POLICY_PATHS.legalHolds, 'Legal holds'],
];

describe('FR-007 locale policy routes', () => {
  beforeEach(() => {
    rbacPaths.length = 0;
    mockGet.mockReset();
    mockGet.mockImplementation((url: string) =>
      Promise.resolve({ data: url === '/settings/locale-policy' ? VIEW : EMPTY_PAGE }),
    );
  });

  it('mounts exactly the seven feature 24 screens under /settings/locale-policy', () => {
    expect(localePolicyRoutes.map((r) => r.path)).toEqual(CASES.map(([path]) => path));
  });

  it.each(CASES)('%s resolves to its screen behind RBACRoute with a named heading', async (path, title) => {
    renderAt(path);
    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    expect(screen.getByRole('main', { name: title })).toBeInTheDocument();
    expect(rbacPaths).toContain(path);
  });

  it('the locale page links to every sub-screen by accessible name', async () => {
    renderAt(LOCALE_POLICY_PATHS.root);
    const nav = await screen.findByRole('navigation', { name: 'Locale policy screens' });
    expect(nav).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Level structure' })).toHaveAttribute('href', LOCALE_POLICY_PATHS.levels);
    expect(screen.getByRole('link', { name: 'Subjects' })).toHaveAttribute('href', LOCALE_POLICY_PATHS.subjects);
    expect(screen.getByRole('link', { name: 'Privacy requests' })).toHaveAttribute(
      'href',
      LOCALE_POLICY_PATHS.privacyRights,
    );
    expect(screen.getByRole('link', { name: 'Safeguarding' })).toHaveAttribute('href', LOCALE_POLICY_PATHS.safeguarding);
  });

  it('safeguarding shows the denied state and separate empty per-domain views, with no API call', async () => {
    renderAt(LOCALE_POLICY_PATHS.safeguarding);
    expect(await screen.findByRole('alert')).toHaveTextContent('You do not have access');
    for (const name of ['Counselling', 'Conduct', 'Health', 'Transport and location', 'Emergency']) {
      expect(screen.getByRole('region', { name })).toBeInTheDocument();
    }
    expect(screen.queryByText(/risk/i)).not.toBeInTheDocument();
    expect(mockGet).not.toHaveBeenCalled();
  });

  it('privacy requests: the initial empty state and the case field have accessible names', async () => {
    renderAt(LOCALE_POLICY_PATHS.privacyRights);
    expect(await screen.findByRole('search', { name: 'Look up a case' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Case reference' })).toBeInTheDocument();
    expect(screen.getByText('Enter a case reference to see its receipt.')).toBeInTheDocument();
    expect(mockGet).not.toHaveBeenCalled();
  });
});
