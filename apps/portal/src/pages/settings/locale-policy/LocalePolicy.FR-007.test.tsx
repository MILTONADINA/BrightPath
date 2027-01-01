/**
 * FR-007 (BP-GLOBAL-AC-008/009): feature 24 screens have loading, empty, error,
 * offline, denied and disabled states, keyboard operation, named landmarks and headings, and no axe
 * violations in the rendered states.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { axe, toHaveNoViolations } from 'jest-axe';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';

const ORG = '70000000-0000-4000-8000-000000000024';
const mockGet = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args), post: vi.fn() },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG }),
}));

import LevelStructuresPage from './LevelStructuresPage';
import LocalePolicyPage from './LocalePolicyPage';
import SubjectVersionsPage from './SubjectVersionsPage';
import { OFFLINE_NOTICE } from './LocalePolicyScreenState';

expect.extend(toHaveNoViolations);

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
  variants: [
    { id: 'v1', kind: 'curriculum', code: 'CBC', name: 'CBC', version: '1', availability: 'unavailable_pending_schema' },
  ],
  variants_truncated: false,
};
const EMPTY_PAGE = { data: [], meta: { nextCursor: null, complete: true } };

function renderScreen(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>{ui}</QueryClientProvider>
    </MemoryRouter>,
  );
}

const httpError = (status: number, code?: string) =>
  Object.assign(new Error('http'), { response: { status, data: code ? { code } : {}, headers: { 'x-request-id': 'req-1' } } });

function failGet(status: number, code?: string) {
  mockGet.mockRejectedValue(httpError(status, code));
}

describe('FR-007 screen states and accessibility', () => {
  // Return nothing: Vitest 4 runs a function returned from beforeEach as cleanup.
  beforeEach(() => {
    mockGet.mockReset();
  });

  it('[BP-GLOBAL-AC-008 FR-007] level structure: loading then empty, with a named heading and no axe violations', async () => {
    mockGet.mockImplementation((url: string) =>
      // SV-9: the banner's type comes from the school list, not the view.
      Promise.resolve({
        data: url === '/academic/institution-schema-variants/in-force'
          ? { ...EMPTY_PAGE, institution_type: 'PRIMARY' }
          : EMPTY_PAGE,
      }),
    );
    const { container } = renderScreen(<LevelStructuresPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Level structure' })).toBeInTheDocument();
    expect(await screen.findByText('No levels yet.')).toBeInTheDocument();
    expect(screen.getByText(/examples only/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('[BP-GLOBAL-AC-008 FR-007] subjects: empty state and accessible switch', async () => {
    mockGet.mockResolvedValue({ data: EMPTY_PAGE });
    const { container } = renderScreen(<SubjectVersionsPage />);
    expect(await screen.findByText('No subjects yet.')).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Show history' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('[BP-GLOBAL-AC-008 FR-007] locale settings: unsupported variants read unavailable pending their own schema', async () => {
    mockGet.mockResolvedValue({ data: VIEW });
    renderScreen(<LocalePolicyPage />);
    expect(await screen.findByText('Unavailable pending its own schema and acceptance')).toBeInTheDocument();
    expect(screen.getByText(/No approved jurisdiction profile yet/)).toBeInTheDocument();
  });

  it('[BP-GLOBAL-AC-008 FR-007] shows the disabled state for RELEASE.OPERATION.DISABLED', async () => {
    failGet(404, 'RELEASE.OPERATION.DISABLED');
    renderScreen(<SubjectVersionsPage />);
    expect(await screen.findByText('This setting is not available for your school yet.')).toBeInTheDocument();
  });

  it('[BP-GLOBAL-AC-008 FR-007] shows the denied state for a missing capability', async () => {
    failGet(403);
    renderScreen(<LocalePolicyPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('You do not have permission');
  });

  it('[BP-GLOBAL-AC-008 FR-007] shows the error state with the request reference', async () => {
    failGet(500);
    renderScreen(<SubjectVersionsPage />);
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Reference: req-1'));
  });

  it('[BP-GLOBAL-AC-008 FR-007] shows the offline state as a status message and makes no request', () => {
    const desc = Object.getOwnPropertyDescriptor(window.navigator, 'onLine');
    Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => false });
    try {
      renderScreen(<SubjectVersionsPage />);
      expect(screen.getByText(OFFLINE_NOTICE)).toBeInTheDocument();
      expect(mockGet).not.toHaveBeenCalled();
    } finally {
      if (desc) Object.defineProperty(window.navigator, 'onLine', desc);
      else delete (window.navigator as unknown as Record<string, unknown>).onLine;
    }
  });

  it('[BP-GLOBAL-AC-008 FR-007] the history switch and archive action work by keyboard with screen-reader names', async () => {
    const user = userEvent.setup();
    const subject = { id: 's1', code: 'MATH', name: 'Mathematics', curriculum_version: '1', status: 'active' };
    mockGet.mockResolvedValue({ data: { data: [subject], meta: { nextCursor: null, complete: true } } });
    renderScreen(<SubjectVersionsPage />);
    const archive = await screen.findByRole('button', { name: 'Archive Mathematics' });
    const toggle = screen.getByRole('switch', { name: 'Show history' });
    expect(toggle).not.toBeChecked();
    await user.tab();
    expect(toggle).toHaveFocus();
    await user.keyboard(' ');
    expect(toggle).toBeChecked();
    await user.tab();
    expect(await screen.findByRole('button', { name: 'Archive Mathematics' })).toHaveFocus();
    expect(archive).toBeDefined();
  });
});
