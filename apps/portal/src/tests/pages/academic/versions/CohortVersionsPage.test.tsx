// BP-ACADEMIC-COHORT-001 portal screen (FR-005): a cohort is saved as a draft,
// is not current until published, supersession drafts the next version under the
// same key, and every version stays in the history.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { post, get } = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post, get } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', organization_id: 'org-1' } }),
}));
vi.mock('@/hooks/useAcademicData', () => ({
  useAcademicYears: () => ({ data: [{ id: 'year-1', name: '2027' }] }),
}));

import CohortVersionsPage from '@/pages/academic/versions/CohortVersionsPage';
import { cohortFormProblem } from '@/pages/academic/versions/cohort-form';

const KEY = '22222222-2222-4222-8222-222222222222';
const VERSION = '33333333-3333-4333-8333-333333333333';

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <CohortVersionsPage />
    </QueryClientProvider>
  );
}

async function chooseYearAndPeriod() {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Academic year' }));
  fireEvent.click(await screen.findByRole('option', { name: '2027' }));
  fireEvent.mouseDown(
    await screen.findByRole('combobox', { name: 'Published calendar (academic period)' })
  );
  fireEvent.click(await screen.findByRole('option', { name: 'Version 1' }));
}

function fillCohort(name = 'Grade 7 North', level = 'G7', capacity = '40') {
  fireEvent.change(screen.getByRole('textbox', { name: 'Cohort name' }), {
    target: { value: name },
  });
  fireEvent.change(screen.getByRole('textbox', { name: 'Level code' }), {
    target: { value: level },
  });
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Capacity' }), {
    target: { value: capacity },
  });
}

const draftRow = {
  id: VERSION,
  cohort_key: KEY,
  version_no: 1,
  calendar_version_id: 'cal-1',
  name: 'Grade 7 North',
  level_code: 'G7',
  capacity: 40,
  status: 'draft',
  published_at: null,
};

describe('BP-ACADEMIC-COHORT-001 cohort versions screen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    get.mockImplementation(async (url: string) => {
      if (url === '/academic-versions/calendars') {
        return {
          data: {
            items: [{ id: 'cal-1', status: 'published', version_no: 1 }],
            total: 1,
            page: 1,
            limit: 100,
          },
        };
      }
      return { data: { items: [], total: 0, page: 1, limit: 100 } };
    });
  });

  it('saves a new cohort as a draft and says it is not current until published', async () => {
    post.mockResolvedValueOnce({ data: draftRow });
    renderPage();
    await chooseYearAndPeriod();
    fillCohort();
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Draft version 1 saved. It is not current until you publish it.'
    );
    expect(post).toHaveBeenCalledWith('/academic-versions/cohorts', {
      intent_id: expect.any(String),
      organization_id: 'org-1',
      calendar_version_id: 'cal-1',
      name: 'Grade 7 North',
      level_code: 'G7',
      capacity: 40,
    });
  });

  it('drafts the next version under an existing key through the supersede route, not as a new cohort', async () => {
    post.mockResolvedValueOnce({ data: { ...draftRow, version_no: 2 } });
    get.mockImplementation(async (url: string) => {
      if (url === '/academic-versions/calendars') {
        return {
          data: {
            items: [{ id: 'cal-1', status: 'published', version_no: 1 }],
            total: 1,
            page: 1,
            limit: 100,
          },
        };
      }
      return { data: { items: [], total: 0, page: 1, limit: 100 } };
    });
    renderPage();
    await chooseYearAndPeriod();
    fillCohort('Grade 7 North', 'G7', '30');
    fireEvent.change(screen.getByRole('textbox', { name: /Existing cohort key/ }), {
      target: { value: KEY },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        `/academic-versions/cohorts/${KEY}/versions`,
        expect.objectContaining({ capacity: 30, organization_id: 'org-1' })
      )
    );
    expect(post).not.toHaveBeenCalledWith('/academic-versions/cohorts', expect.anything());
  });

  it('publishes a draft from the history table through the publish route for that version', async () => {
    get.mockImplementation(async (url: string) => {
      if (url === '/academic-versions/calendars') {
        return {
          data: {
            items: [{ id: 'cal-1', status: 'published', version_no: 1 }],
            total: 1,
            page: 1,
            limit: 100,
          },
        };
      }
      return { data: { items: [draftRow], total: 1, page: 1, limit: 100 } };
    });
    post.mockResolvedValueOnce({
      data: { ...draftRow, status: 'published', published_at: '2027-01-02T00:00:00.000Z' },
    });
    renderPage();
    await chooseYearAndPeriod();
    fireEvent.change(screen.getByRole('textbox', { name: /Existing cohort key/ }), {
      target: { value: KEY },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Show history' }));
    const table = await screen.findByRole('table', { name: 'Cohort versions' });
    fireEvent.click(within(table).getByRole('button', { name: 'Publish version 1' }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        `/academic-versions/cohorts/${KEY}/versions/${VERSION}/publish`,
        { organization_id: 'org-1' }
      )
    );
    expect(await screen.findByRole('status')).toHaveTextContent('Version 1 is now current');
  });

  it('shows the backend refusal code when publish is refused, and keeps the history visible', async () => {
    get.mockImplementation(async (url: string) => {
      if (url === '/academic-versions/calendars') {
        return {
          data: {
            items: [{ id: 'cal-1', status: 'published', version_no: 1 }],
            total: 1,
            page: 1,
            limit: 100,
          },
        };
      }
      return { data: { items: [draftRow], total: 1, page: 1, limit: 100 } };
    });
    post.mockRejectedValueOnce({
      response: { data: { message: 'academic.cohort_period_not_published' } },
    });
    renderPage();
    await chooseYearAndPeriod();
    fireEvent.change(screen.getByRole('textbox', { name: /Existing cohort key/ }), {
      target: { value: KEY },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Show history' }));
    const table = await screen.findByRole('table', { name: 'Cohort versions' });
    fireEvent.click(within(table).getByRole('button', { name: 'Publish version 1' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'academic.cohort_period_not_published'
    );
    expect(screen.getByRole('table', { name: 'Cohort versions' })).toBeInTheDocument();
  });

  it('refuses a cohort key that is not a UUID before any request is sent', async () => {
    renderPage();
    await chooseYearAndPeriod();
    fillCohort();
    fireEvent.change(screen.getByRole('textbox', { name: /Existing cohort key/ }), {
      target: { value: 'not-a-key' },
    });
    expect(screen.getByText('The cohort key must be a UUID.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
  });

  it('gives a plain reason for an invalid level code or capacity', () => {
    const base = { calendarVersionId: 'cal-1', name: 'Grade 7', levelCode: 'G7', capacity: '40' };
    expect(cohortFormProblem({ ...base, levelCode: 'G 7!' })).toMatch(/level code/);
    expect(cohortFormProblem({ ...base, capacity: '0' })).toMatch(
      /Capacity must be a whole number/
    );
    expect(cohortFormProblem({ ...base, capacity: '40.5' })).toMatch(
      /Capacity must be a whole number/
    );
    expect(cohortFormProblem({ ...base, calendarVersionId: '' })).toMatch(/published calendar/);
    expect(cohortFormProblem(base)).toBeNull();
  });
});
