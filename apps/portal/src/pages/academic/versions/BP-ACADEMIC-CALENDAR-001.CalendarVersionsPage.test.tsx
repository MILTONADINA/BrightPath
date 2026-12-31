/**
 * BP-ACADEMIC-CALENDAR-001 (feature 31 FR-003, FR-004): the school calendar
 * screen sends exactly the openapi.json requests, reads the `{ success, data }`
 * envelope, shows every draft error the server reports, and publishes a draft
 * only after a deliberate confirmation against the published version reviewed.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { axe, toHaveNoViolations } from 'jest-axe';
import { emittable } from '@/tests/support/capability-stand-in';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (url: string, ...args: unknown[]) => url === '/academic/calendar-years'
      ? Promise.resolve(envelope({ data: [{ id: YEAR, name: '2027', start_date: '2027-01-04', end_date: '2027-11-26', published_calendar: null }], meta: { limit: 100, hasMore: false } }))
      : mockGet(url, ...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));
// The pickers ask for a list only while the projection admits its capability.
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({}) }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: (operation: string) =>
    emittable(['BP-ACADEMIC-CALENDAR-001', 'BP-ACADEMIC-COHORT-001', 'BP-ACADEMIC-ASSIGNMENT-001']).has(operation),
}));

import CalendarVersionsPage from './CalendarVersionsPage';
import { parseTerms } from './academic-version-helpers';

expect.extend(toHaveNoViolations);

const YEAR = '5e1f0003-0000-4000-8000-000000000001';
const PUBLISHED = '7a000000-0000-4000-8000-000000000001';
const DRAFT = '7a000000-0000-4000-8000-000000000002';
const envelope = <T,>(data: T) => ({ data: { success: true, data } });
const term = { term_no: 1, label: 'Term 1', starts_on: '2026-11-01', ends_on: '2026-12-15' };
const version = (id: string, version_no: number, status: string) => ({
  id,
  academic_year_id: YEAR,
  version_no,
  status,
  published_at: null,
  terms: [term],
});

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <CalendarVersionsPage />
    </QueryClientProvider>,
  );
}

async function openYear(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('combobox', { name: 'Academic year' }));
  await user.click(await screen.findByRole('option', { name: /^2027/ }));
}

describe('BP-ACADEMIC-CALENDAR-001 school calendar versions screen', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  it('BP-ACADEMIC-CALENDAR-001: parses one term per line and refuses an incomplete line', () => {
    expect(parseTerms('Term 1, 2026-11-01, 2026-12-15\nTerm 2, 2027-01-06, 2027-03-30')).toEqual([
      term,
      { term_no: 2, label: 'Term 2', starts_on: '2027-01-06', ends_on: '2027-03-30' },
    ]);
    expect(parseTerms('Term 1, 2026-11-01')).toBeNull();
    expect(parseTerms('')).toBeNull();
  });

  it('BP-ACADEMIC-CALENDAR-001: drafts a version with POST /academic/calendars and reads the history from the envelope', async () => {
    const user = userEvent.setup();
    mockGet.mockResolvedValue(envelope({ data: [], meta: { limit: 50, hasMore: false } }));
    mockPost.mockResolvedValue(envelope(version(DRAFT, 1, 'draft')));
    const { container } = renderPage();
    await openYear(user);
    expect(await screen.findByText('No calendar versions for this year yet.')).toBeInTheDocument();
    expect(mockGet).toHaveBeenCalledWith('/academic/calendars', { params: { academic_year_id: YEAR, limit: 50 } });
    expect(await axe(container)).toHaveNoViolations();

    await user.type(screen.getByLabelText(/^Terms, one per line/), 'Term 1, 2026-11-01, 2026-12-15');
    await user.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(await screen.findByText(/Draft saved as version 1\./)).toBeInTheDocument();
    const [url, body] = mockPost.mock.calls[0];
    expect(url).toBe('/academic/calendars');
    expect(body).toEqual({ intent_id: expect.stringMatching(/^[0-9a-f-]{36}$/), academic_year_id: YEAR, terms: [term] });
  });

  it('BP-ACADEMIC-CALENDAR-001: shows every draft error of a refused draft (FR-004)', async () => {
    const user = userEvent.setup();
    mockGet.mockResolvedValue(envelope({ data: [], meta: { limit: 50, hasMore: false } }));
    mockPost.mockRejectedValue({
      response: {
        status: 422,
        data: {
          success: false,
          error: {
            code: 'ACADEMIC_CALENDAR_DRAFT_INVALID',
            message: 'The calendar draft has errors.',
            details: { errors: [{ code: 'TERM_OUTSIDE_YEAR', term_no: 1 }, { code: 'TERMS_OVERLAP', term_no: 1, other_term_no: 2 }] },
          },
        },
      },
    });
    renderPage();
    await openYear(user);
    await user.type(await screen.findByLabelText(/^Terms, one per line/), 'Term 1, 2026-11-01, 2026-12-15');
    await user.click(screen.getByRole('button', { name: 'Save draft' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Check the details');
    expect(within(alert).getByText('Term 1: The term falls outside the academic year.')).toBeInTheDocument();
    expect(within(alert).getByText('Terms 1 and 2: Two terms overlap.')).toBeInTheDocument();
  });

  it('BP-ACADEMIC-CALENDAR-001: publishes a validated draft only after confirmation, superseding the reviewed published version', async () => {
    const user = userEvent.setup();
    mockGet.mockImplementation((url: string) =>
      Promise.resolve(
        url.endsWith('/validation')
          ? envelope({ id: DRAFT, status: 'draft', errors: [] })
          : envelope({ data: [version(DRAFT, 2, 'draft'), version(PUBLISHED, 1, 'published')], meta: { limit: 50, hasMore: false } }),
      ),
    );
    mockPost.mockResolvedValue(envelope(version(DRAFT, 2, 'published')));
    renderPage();
    await openYear(user);
    await user.click(await screen.findByRole('button', { name: 'Publish version 2' }));
    const dialog = screen.getByRole('dialog', { name: 'Publish calendar version 2?' });
    expect(dialog).toHaveTextContent('It replaces version 1, which stays readable as history.');
    expect(mockPost).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Publish' }));
    expect(await screen.findByText(/Version 2 published\./)).toBeInTheDocument();
    expect(mockGet).toHaveBeenCalledWith(`/academic/calendars/${DRAFT}/validation`);
    expect(mockPost).toHaveBeenCalledWith(`/academic/calendars/${DRAFT}/publish`, {
      intent_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      supersedes_version_id: PUBLISHED,
    });
  });

  it('BP-ACADEMIC-CALENDAR-001: a draft with validation errors is not published', async () => {
    const user = userEvent.setup();
    mockGet.mockImplementation((url: string) =>
      Promise.resolve(
        url.endsWith('/validation')
          ? envelope({ id: DRAFT, status: 'draft', errors: [{ code: 'NO_TERMS', term_no: null }] })
          : envelope({ data: [version(DRAFT, 1, 'draft')], meta: { limit: 50, hasMore: false } }),
      ),
    );
    renderPage();
    await openYear(user);
    await user.click(await screen.findByRole('button', { name: 'Publish version 1' }));
    const dialog = screen.getByRole('dialog', { name: 'Publish calendar version 1?' });
    await user.click(within(dialog).getByRole('button', { name: 'Publish' }));
    await waitFor(() => expect(within(dialog).getByText('Add at least one term.')).toBeInTheDocument());
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('BP-ACADEMIC-CALENDAR-001: a non-school institution reads the server\'s unavailable outcome', async () => {
    const user = userEvent.setup();
    mockGet.mockResolvedValue(envelope({ data: [], meta: { limit: 50, hasMore: false } }));
    mockPost.mockRejectedValue({
      response: { status: 409, data: { error: { code: 'ACADEMIC_INSTITUTION_MODEL_UNAVAILABLE', message: 'Unavailable for this institution type.' } } },
    });
    renderPage();
    await openYear(user);
    await user.type(await screen.findByLabelText(/^Terms, one per line/), 'Term 1, 2026-11-01, 2026-12-15');
    await user.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Not available for this institution type');
  });
});
