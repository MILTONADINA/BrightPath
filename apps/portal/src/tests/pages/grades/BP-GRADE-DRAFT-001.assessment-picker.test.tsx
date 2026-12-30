/**
 * BP-GRADE-DRAFT-001: grade entry lists the assessments assigned to the teacher, who picks one
 * without carrying an id (feature-01 Screen Requirements, "Grade entry assessment choice").
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const get = vi.hoisted(() => vi.fn());
const cohort = vi.hoisted(() => vi.fn());

vi.mock('@/lib/backend-api', () => ({ backendApi: { get, put: vi.fn(), post: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'school-1' }),
}));
vi.mock('@/lib/api/grades/assessments', () => ({ fetchAssessmentById: vi.fn() }));
vi.mock('@/lib/api/academic-publication/grade-drafts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  fetchGradeDraftCohort: cohort,
}));
vi.mock('@/components/grades/lifecycle-entry/GradeLifecycleEntry', () => ({
  GradeLifecycleEntry: ({ assessmentId, assessmentName }: Record<string, string>) => (
    <div data-testid="entry">{`${assessmentId}|${assessmentName}`}</div>
  ),
}));
vi.mock('@/components/shared/PageHeader', () => ({ PageHeader: () => <div /> }));

import GradeEntry from '@/pages/grades/GradeEntry';

const ASSIGNMENTS = {
  items: [
    {
      assignment_id: 'a1',
      subject_id: 'subject-1',
      subject_name: 'Mathematics',
      cohort_id: 'cohort-1',
      cohort_name: 'Grade 4',
      periods: [{ id: 'term-1', name: 'Term 1' }],
    },
  ],
  has_more: false,
  next_cursor: null,
};
const DEFINITIONS = {
  items: [
    {
      definition_id: 'definition-1',
      subject_id: 'subject-1',
      cohort_id: 'cohort-1',
      component_key: 'midterm',
      assessment_date: '2026-10-01',
    },
  ],
  has_more: false,
  next_cursor: null,
};
const page = (data: unknown) => Promise.resolve({ data });
const serve = (definitions: () => Promise<unknown> = () => page(DEFINITIONS)) =>
  get.mockImplementation((url: string) =>
    url === '/academic/assessment-assignments' ? page(ASSIGNMENTS) : definitions()
  );

const open = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>
        <GradeEntry />
      </MemoryRouter>
    </QueryClientProvider>
  );

const choose = async (user: ReturnType<typeof userEvent.setup>, field: RegExp, option: RegExp) => {
  await user.click(await screen.findByRole('combobox', { name: field }));
  await user.click(within(await screen.findByRole('listbox')).getByRole('option', { name: option }));
};

describe('BP-GRADE-DRAFT-001 grade entry assessment choice', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cohort.mockResolvedValue({
      assessment_id: 'definition-1',
      max_value: '20',
      learners: [{ learner_id: 'l1', label: 'Learner One' }],
      latest_versions: [],
      truncated: false,
    });
  });

  it('BP-GRADE-DRAFT-001: the teacher picks an assigned assessment and its roster opens', async () => {
    serve();
    const user = userEvent.setup();
    open();
    await choose(user, /period/i, /Term 1/);
    await choose(user, /your assessments/i, /Mathematics - Grade 4: midterm/);
    expect(await screen.findByTestId('entry')).toHaveTextContent(
      'definition-1|Mathematics - Grade 4: midterm'
    );
    expect(cohort).toHaveBeenCalledWith('definition-1');
    expect(get).toHaveBeenCalledWith('/academic/assessment-assignments', {
      params: { organization_id: 'school-1', limit: 100 },
    });
    expect(get).toHaveBeenCalledWith('/academic/assessments', {
      params: { organization_id: 'school-1', period_id: 'term-1', limit: 100 },
    });
  });

  it('INV-TRUTH-001: a failed read is not shown as empty and can be retried', async () => {
    get.mockRejectedValueOnce(new Error('down'));
    const user = userEvent.setup();
    open();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByText(/no assigned subject/i)).toBeNull();
    serve();
    await user.click(within(alert).getByRole('button', { name: /retry/i }));
    expect(await screen.findByRole('combobox', { name: /period/i })).toBeInTheDocument();
  });

  it('BP-GRADE-DRAFT-001: says when no assignment or no assessment exists', async () => {
    get.mockImplementation(() => page({ items: [], has_more: false, next_cursor: null }));
    open();
    await waitFor(() =>
      expect(screen.getByText('You have no assigned subject and class.')).toBeInTheDocument()
    );
  });

  it('BP-GRADE-DRAFT-001: says when the period has no assessment', async () => {
    serve(() => page({ items: [], has_more: false, next_cursor: null }));
    const user = userEvent.setup();
    open();
    await choose(user, /period/i, /Term 1/);
    expect(
      await screen.findByText('No assessment is defined for your classes in this period.')
    ).toBeInTheDocument();
  });

  it('BP-RELEASE-AC-001: says when the release does not offer the list', async () => {
    get.mockRejectedValue(
      Object.assign(new Error('unavailable'), {
        response: { status: 503, data: { code: 'RELEASE_AUTHORITY_UNAVAILABLE' } },
      })
    );
    open();
    expect(
      await screen.findByText("This is not available in your school's release.")
    ).toBeInTheDocument();
  });

  it('BP-GRADE-DRAFT-001: an assessment beyond the first page is reached by Show more, not by a typed id', async () => {
    get.mockImplementation((url: string, config?: { params?: { cursor?: string } }) => {
      if (url === '/academic/assessment-assignments') return page(ASSIGNMENTS);
      return config?.params?.cursor
        ? page({
            ...DEFINITIONS,
            items: [{ ...DEFINITIONS.items[0], definition_id: 'definition-101', component_key: 'endterm' }],
          })
        : page({ ...DEFINITIONS, has_more: true, next_cursor: 'definition-1' });
    });
    const user = userEvent.setup();
    open();
    await choose(user, /period/i, /Term 1/);
    await user.click(await screen.findByRole('button', { name: 'Show more assessments' }));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Show more assessments' })).toBeNull()
    );
    await choose(user, /your assessments/i, /Mathematics - Grade 4: endterm/);
    expect(cohort).toHaveBeenCalledWith('definition-101');
    expect(get).toHaveBeenCalledWith('/academic/assessments', {
      params: { organization_id: 'school-1', period_id: 'term-1', limit: 100, cursor: 'definition-1' },
    });
  });
});
