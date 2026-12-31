/**
 * BP-GLOBAL-AC-008 FR-007, feature 24: every screen of the feature (level
 * structure, subjects, locale settings, privacy requests, safeguarding) renders
 * its loading, empty, error, offline and denied states with their own
 * accessible message, and every interactive control is reachable by keyboard
 * and has an accessible name. Real components; only the backend client is
 * mocked. Complements LocalePolicy.FR-007.test.tsx.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { axe, toHaveNoViolations } from 'jest-axe';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';

const ORG = '70000000-0000-4000-8000-000000000024';
const CASE_ID = '80000000-0000-4000-8000-000000000024';
const mockGet = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: (url: string, config?: unknown) => withSchoolVariants(mockGet, () => [])(url, config), post: vi.fn() },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG }),
}));

import { withSchoolVariants } from '@/tests/support/school-variants-stub';
import LevelStructuresPage from './LevelStructuresPage';
import LocalePolicyPage from './LocalePolicyPage';
import PrivacyRightsConsolePage from './PrivacyRightsConsolePage';
import SafeguardingDomainsPage from './SafeguardingDomainsPage';
import SubjectVersionsPage from './SubjectVersionsPage';
import { OFFLINE_NOTICE } from './LocalePolicyScreenState';

expect.extend(toHaveNoViolations);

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
const DENIED = 'You do not have permission to view or change this setting for this school.';

const FETCHING = [
  ['level structure', LevelStructuresPage, 'Loading level structure versions'],
  ['subjects', SubjectVersionsPage, null],
  ['locale settings', LocalePolicyPage, 'Loading locale settings'],
] as const;

function renderScreen(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>{ui}</QueryClientProvider>
    </MemoryRouter>,
  );
}

const httpError = (status: number) =>
  Object.assign(new Error('http'), {
    response: { status, data: {}, headers: { 'x-request-id': 'req-24' } },
  });

function goOffline<T>(run: () => T): T {
  const desc = Object.getOwnPropertyDescriptor(window.navigator, 'onLine');
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => false });
  try {
    return run();
  } finally {
    if (desc) Object.defineProperty(window.navigator, 'onLine', desc);
    else Reflect.deleteProperty(window.navigator, 'onLine');
  }
}

describe('BP-GLOBAL-AC-008 FR-007 feature 24 every screen', () => {
  beforeEach(() => {
    mockGet.mockReset();
  });

  it.each(FETCHING)('BP-GLOBAL-AC-008 FR-007: %s shows a named loading status while the read is pending', (_n, Page) => {
    mockGet.mockReturnValue(new Promise(() => undefined));
    renderScreen(<Page />);
    expect(screen.getAllByRole('status').length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  });

  it('BP-GLOBAL-AC-008 FR-007: level structure names its loading state in text', () => {
    mockGet.mockReturnValue(new Promise(() => undefined));
    renderScreen(<LevelStructuresPage />);
    expect(screen.getByText('Loading level structure versions')).toBeInTheDocument();
  });

  it('BP-GLOBAL-AC-008 FR-007: locale settings names its loading state in text', () => {
    mockGet.mockReturnValue(new Promise(() => undefined));
    renderScreen(<LocalePolicyPage />);
    expect(screen.getByText('Loading locale settings')).toBeInTheDocument();
  });

  it.each(FETCHING)('BP-GLOBAL-AC-008 FR-007: %s shows its own error message with the request reference', async (_n, Page) => {
    mockGet.mockRejectedValue(httpError(500));
    renderScreen(<Page />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong. Try again. Reference: req-24');
  });

  it.each(FETCHING)('BP-GLOBAL-AC-008 FR-007: %s shows its denied message and no data', async (_n, Page) => {
    mockGet.mockRejectedValue(httpError(403));
    renderScreen(<Page />);
    expect(await screen.findByRole('alert')).toHaveTextContent(DENIED);
  });

  it.each(FETCHING)('BP-GLOBAL-AC-008 FR-007: %s shows the offline notice and makes no request', (_n, Page) => {
    goOffline(() => {
      renderScreen(<Page />);
      expect(screen.getByText(OFFLINE_NOTICE)).toBeInTheDocument();
      expect(mockGet).not.toHaveBeenCalled();
    });
  });

  it('BP-GLOBAL-AC-008 FR-007: locale settings and subjects have an empty state with no axe violation', async () => {
    mockGet.mockResolvedValue({ data: VIEW });
    const locale = renderScreen(<LocalePolicyPage />);
    expect(await screen.findByText(/No approved jurisdiction profile yet/)).toBeInTheDocument();
    expect(await axe(locale.container)).toHaveNoViolations();
    locale.unmount();
    mockGet.mockResolvedValue({ data: EMPTY_PAGE });
    const subjects = renderScreen(<SubjectVersionsPage />);
    expect(await screen.findByText('No subjects yet.')).toBeInTheDocument();
    expect(await axe(subjects.container)).toHaveNoViolations();
  });

  it('BP-GLOBAL-AC-008 FR-007: level structure create form fields are reachable by keyboard and named', async () => {
    const user = userEvent.setup();
    mockGet.mockImplementation((url: string) =>
      Promise.resolve({ data: url === '/settings/locale-policy' ? VIEW : EMPTY_PAGE }),
    );
    renderScreen(<LevelStructuresPage />);
    const variant = await screen.findByRole('combobox', { name: 'Adopted variant' });
    const date = screen.getByRole('textbox', { name: 'Effective from (YYYY-MM-DD)' });
    const levels = screen.getByRole('textbox', { name: 'Levels, one per line as CODE, Name' });
    const save = screen.getByRole('button', { name: 'Save level structure' });
    await user.tab();
    expect(variant).toHaveFocus();
    await user.tab();
    expect(date).toHaveFocus();
    await user.tab();
    expect(levels).toHaveFocus();
    await user.tab();
    expect(save).toHaveFocus();
    await user.keyboard(' ');
    expect(await screen.findByText('Choose the variant your school has adopted.')).toBeInTheDocument();
  });

  it('BP-GLOBAL-AC-008 FR-007: privacy requests shows empty, then loading, then its receipt, by keyboard alone', async () => {
    const user = userEvent.setup();
    let release: (value: unknown) => void = () => undefined;
    mockGet.mockReturnValue(new Promise((resolve) => (release = resolve)));
    const { container } = renderScreen(<PrivacyRightsConsolePage />);
    expect(screen.getByText('Enter a case reference to see its receipt.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show receipt' })).toBeDisabled();
    await user.tab();
    expect(screen.getByRole('textbox', { name: 'Case reference' })).toHaveFocus();
    await user.keyboard(`${CASE_ID}{Enter}`);
    expect(await screen.findByText('Loading case receipt')).toBeInTheDocument();
    release({
      data: { id: CASE_ID, right_kind: 'erasure', state: 'in_progress', deadline_policy_ref: null, work_items: [] },
    });
    expect(await screen.findByText('No work has been planned for this case yet.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Case receipt' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('BP-GLOBAL-AC-008 FR-007: privacy requests shows its own error and denied messages for a looked-up case', async () => {
    const user = userEvent.setup();
    mockGet.mockRejectedValue(httpError(500));
    const first = renderScreen(<PrivacyRightsConsolePage />);
    await user.type(screen.getByRole('textbox', { name: 'Case reference' }), `${CASE_ID}{Enter}`);
    expect(await screen.findByRole('alert')).toHaveTextContent('Reference: req-24');
    first.unmount();
    mockGet.mockRejectedValue(httpError(403));
    renderScreen(<PrivacyRightsConsolePage />);
    await user.type(screen.getByRole('textbox', { name: 'Case reference' }), `${CASE_ID}{Enter}`);
    expect(await screen.findByRole('alert')).toHaveTextContent(DENIED);
  });

  it('BP-GLOBAL-AC-008 FR-007: privacy requests shows the offline notice, disables the lookup and makes no request', () => {
    goOffline(() => {
      renderScreen(<PrivacyRightsConsolePage />);
      expect(screen.getByText(OFFLINE_NOTICE)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Show receipt' })).toBeDisabled();
      expect(mockGet).not.toHaveBeenCalled();
    });
  });

  it('BP-GLOBAL-AC-008 FR-007: safeguarding shows the denied message and an empty state for each separate area, with no request', async () => {
    const { container } = renderScreen(<SafeguardingDomainsPage />);
    expect(screen.getByRole('alert')).toHaveTextContent('You do not have access to safeguarding information on this page.');
    expect(screen.getAllByText(/Nothing is recorded here/)).toHaveLength(5);
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(5);
    expect(mockGet).not.toHaveBeenCalled();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('BP-GLOBAL-AC-008 FR-007: safeguarding shows the offline notice', () => {
    goOffline(() => {
      renderScreen(<SafeguardingDomainsPage />);
      expect(screen.getByText(OFFLINE_NOTICE)).toBeInTheDocument();
    });
  });
});
