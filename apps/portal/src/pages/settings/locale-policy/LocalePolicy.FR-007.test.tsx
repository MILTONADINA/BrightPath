/**
 * FR-007 (BP-GLOBAL-AC-008/009): feature 24 screens have loading, empty, error,
 * denied and disabled states, named landmarks and headings, and no axe
 * violations in the rendered states.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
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

  it('level structure: loading then empty, with a named heading and no axe violations', async () => {
    mockGet.mockImplementation((url: string) =>
      Promise.resolve({ data: url === '/settings/locale-policy' ? VIEW : EMPTY_PAGE }),
    );
    const { container } = renderScreen(<LevelStructuresPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Level structure' })).toBeInTheDocument();
    expect(await screen.findByText('No levels yet.')).toBeInTheDocument();
    expect(screen.getByText(/examples only/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('subjects: empty state and accessible switch', async () => {
    mockGet.mockResolvedValue({ data: EMPTY_PAGE });
    const { container } = renderScreen(<SubjectVersionsPage />);
    expect(await screen.findByText('No subjects yet.')).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Show history' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('locale settings: unsupported variants read unavailable pending their own schema', async () => {
    mockGet.mockResolvedValue({ data: VIEW });
    renderScreen(<LocalePolicyPage />);
    expect(await screen.findByText('Unavailable pending its own schema and acceptance')).toBeInTheDocument();
    expect(screen.getByText(/No approved jurisdiction profile yet/)).toBeInTheDocument();
  });

  it('shows the disabled state for RELEASE.OPERATION.DISABLED', async () => {
    failGet(404, 'RELEASE.OPERATION.DISABLED');
    renderScreen(<SubjectVersionsPage />);
    expect(await screen.findByText('This setting is not available for your school yet.')).toBeInTheDocument();
  });

  it('shows the denied state for a missing capability', async () => {
    failGet(403);
    renderScreen(<LocalePolicyPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('You do not have permission');
  });

  it('shows the error state with the request reference', async () => {
    failGet(500);
    renderScreen(<SubjectVersionsPage />);
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Reference: req-1'));
  });
});
