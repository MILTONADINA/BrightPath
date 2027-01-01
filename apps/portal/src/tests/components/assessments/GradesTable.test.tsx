/**
 * FR-019 — the portal grade list reads the paged published projection for one
 * chosen assessment (features/feature-01-academic-publication.md). The mock is
 * at the transport, so the paths the list requests are what is asserted.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { ReactElement } from 'react';
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AxiosError, AxiosHeaders } from 'axios';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get, post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

import GradesTable from '@/components/assessments/GradesTable';

const PUBLISHED = '/academic-publication/grades/published';
const MIDTERM = '11111111-1111-4111-8111-111111111111';
const FINAL = '22222222-2222-4222-8222-222222222222';
const LEARNER_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const LEARNER_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const LOAD_FAILED = 'Could not load. Try again.';
const NOT_IN_RELEASE = "This is not available in your school's release.";

const ASSESSMENTS = [
  { id: MIDTERM, name: 'Midterm', type: 'exam', max_marks: 100 },
  { id: FINAL, name: 'Final', type: 'exam', max_marks: 100 },
];

const SCHOOL_BANDS = [
  { grade: 'DIST', min_score: 80, max_score: 100, points: 3, description: '' },
  { grade: 'MERIT', min_score: 60, max_score: 79, points: 2, description: '' },
  { grade: 'PASS', min_score: 40, max_score: 59, points: 1, description: '' },
  { grade: 'FAIL', min_score: 0, max_score: 39, points: 0, description: '' },
];

const row = (learner: string, value: string | null = '70') => ({
  learner_id: learner,
  assessment_id: MIDTERM,
  grade_version_id: `version-${learner}`,
  version: 2,
  value,
  value_status: value === null ? 'NOT_ENTERED' : 'ENTERED',
  max_value: '100',
  projection_version: 1,
});

const page = (items: unknown[], nextCursor: string | null = null) => ({
  items,
  pagination: 'LIVE_KEYSET',
  next_cursor: nextCursor,
});

function refusal(status: number, code: string): AxiosError {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError('refused', 'ERR_BAD_RESPONSE', config, {}, {
    status,
    statusText: 'refused',
    headers: {},
    config,
    data: { error: { code, message: 'refused' } },
  });
}

type Answer = (params: Record<string, unknown>) => Promise<unknown>;

/** Route the transport mock by path; each answer may be overridden per test. */
function server(answers: { assessments?: Answer; published?: Answer } = {}) {
  get.mockImplementation((url: string, options?: { params?: Record<string, unknown> }) => {
    const params = options?.params ?? {};
    if (url === '/assessments') {
      return answers.assessments?.(params) ?? Promise.resolve({ data: ASSESSMENTS });
    }
    if (url === PUBLISHED) {
      return answers.published?.(params) ?? Promise.resolve({ data: page([row(LEARNER_A)]) });
    }
    if (url === '/grading/scale/effective') {
      return Promise.resolve({ data: SCHOOL_BANDS });
    }
    // The retired list read: were it still called, it would hand back rows the
    // published projection never offered.
    if (url === '/grades/list') {
      return Promise.resolve({
        data: [
          {
            id: 'legacy-1',
            score: 55,
            assessment_id: MIDTERM,
            students: { admission_number: 'X1', profiles: [{ full_name: 'Another Learner' }] },
            assessments: { name: 'Midterm', total_marks: 100 },
          },
        ],
      });
    }
    return Promise.reject(new Error(`unexpected read ${url}`));
  });
}

const publishedCalls = () => get.mock.calls.filter(([url]) => url === PUBLISHED);

const wrap = (ui: ReactElement) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );

async function choose(name: string) {
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: /Assessment/ }));
  fireEvent.click(await screen.findByRole('option', { name }));
}

beforeEach(() => {
  get.mockReset();
});

afterEach(() => {
  onlineManager.setOnline(true);
});

describe('GradesTable — published grades (FR-019-AC-001)', () => {
  it('AC2 refreshes a previously empty published tab after first publication', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, refetchOnMount: false } } });
    const visit = () => render(<QueryClientProvider client={client}><MemoryRouter><GradesTable searchQuery="" /></MemoryRouter></QueryClientProvider>);
    server({ published: async () => ({ data: page([]) }) });
    const first = visit();
    await choose('Midterm');
    expect(await screen.findByText(/currently published/)).toBeInTheDocument();
    first.unmount();
    server();
    visit();
    await choose('Midterm');
    expect(await screen.findByText(LEARNER_A)).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/assessments', { params: { limit: 100, publication: 'publish' } });
  });

  it('reads nothing but the published page of the chosen assessment', async () => {
    server();
    wrap(<GradesTable searchQuery="" />);
    expect(await screen.findByText('Choose an assessment to see its published grades.')).toBeInTheDocument();
    expect(publishedCalls()).toHaveLength(0);

    await choose('Midterm');

    expect(await screen.findByText(LEARNER_A)).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Grades list' })).toBeInTheDocument();
    expect(screen.getByText('70 / 100')).toBeInTheDocument();
    expect(screen.getByText('v2')).toBeInTheDocument();
    expect(publishedCalls()).toEqual([[PUBLISHED, { params: { assessment_id: MIDTERM, limit: 50 } }]]);
    expect(get.mock.calls.map(([url]) => url)).not.toContain('/grades/list');
    expect(screen.queryByRole('button', { name: 'Edit grade' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  });

  it('offers the next page while the server returns a cursor', async () => {
    server({
      published: (params) =>
        Promise.resolve({
          data: params.cursor ? page([row(LEARNER_B, '40')]) : page([row(LEARNER_A)], LEARNER_A),
        }),
    });
    wrap(<GradesTable searchQuery="" />);
    await choose('Midterm');

    fireEvent.click(await screen.findByRole('button', { name: 'Load more' }));

    expect(await screen.findByText(LEARNER_B)).toBeInTheDocument();
    expect(screen.getByText(LEARNER_A)).toBeInTheDocument();
    expect(publishedCalls()[1]).toEqual([
      PUBLISHED,
      { params: { assessment_id: MIDTERM, cursor: LEARNER_A, limit: 50 } },
    ]);
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
  });

  it('shows a value never entered as "Not entered", never as zero', async () => {
    server({ published: () => Promise.resolve({ data: page([row(LEARNER_A, null)]) }) });
    wrap(<GradesTable searchQuery="" />);
    await choose('Midterm');

    expect(await screen.findByText('Not entered')).toBeInTheDocument();
    expect(screen.queryByText(/0\s*\/\s*100/)).toBeNull();
    expect(screen.queryByText('0%')).toBeNull();
    expect(screen.queryByText('FAIL')).toBeNull();
  });

  it('says so when nothing on the assessment is published', async () => {
    server({ published: () => Promise.resolve({ data: page([]) }) });
    wrap(<GradesTable searchQuery="" />);
    await choose('Midterm');

    expect(await screen.findByText('No grade on this assessment is currently published.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('does not say nothing is published while the server still returns a cursor', async () => {
    server({ published: () => Promise.resolve({ data: page([], LEARNER_A) }) });
    wrap(<GradesTable searchQuery="" />);
    await choose('Midterm');

    expect(await screen.findByRole('button', { name: 'Load more' })).toBeInTheDocument();
    expect(screen.queryByText('No grade on this assessment is currently published.')).toBeNull();
  });

  it('narrows the assessment choices by the trimmed search text, without sending it', async () => {
    server();
    wrap(<GradesTable searchQuery="  fin " />);
    fireEvent.mouseDown(await screen.findByRole('combobox', { name: /Assessment/ }));

    expect(await screen.findByRole('option', { name: 'Final' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Midterm' })).toBeNull();
    for (const [, options] of get.mock.calls) {
      expect((options as { params?: object } | undefined)?.params ?? {}).not.toHaveProperty('search');
    }
  });

  // The row carries no letter or percentage, so the list derives none. The
  // server mock would hand the school's bands to a list that asked for them.
  it('shows only projection fields: no derived letter or percentage, no scale read', async () => {
    server();
    wrap(<GradesTable searchQuery="" />);
    await choose('Midterm');
    await screen.findByText(LEARNER_A);

    expect(screen.getAllByRole('columnheader').map((th) => th.textContent)).toEqual([
      'Learner',
      'Version',
      'Score',
    ]);
    await waitFor(() => expect(screen.getAllByRole('cell')).toHaveLength(3));
    expect(screen.queryByText('MERIT')).toBeNull();
    expect(screen.queryByText('70%')).toBeNull();
    expect(get.mock.calls.map(([url]) => url)).not.toContain('/grading/scale/effective');
  });
});

describe('GradesTable — failed and refused reads (FR-019-AC-002)', () => {
  it('announces a failed grade read with a retry, never the empty state', async () => {
    let attempts = 0;
    server({
      published: () => {
        attempts += 1;
        return attempts === 1
          ? Promise.reject(refusal(500, 'SYSTEM.INTERNAL'))
          : Promise.resolve({ data: page([row(LEARNER_A)]) });
      },
    });
    wrap(<GradesTable searchQuery="" />);
    await choose('Midterm');

    expect(await screen.findByRole('alert')).toHaveTextContent(LOAD_FAILED);
    expect(screen.queryByText('No grade on this assessment is currently published.')).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText(LEARNER_A)).toBeInTheDocument();
  });

  it('announces a failed assessment read with a retry', async () => {
    server({ assessments: () => Promise.reject(refusal(500, 'SYSTEM.INTERNAL')) });
    wrap(<GradesTable searchQuery="" />);

    expect(await screen.findByRole('alert')).toHaveTextContent(LOAD_FAILED);
    expect(screen.queryByText('No assessments yet.')).toBeNull();
    const before = get.mock.calls.filter(([url]) => url === '/assessments').length;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() =>
      expect(get.mock.calls.filter(([url]) => url === '/assessments').length).toBeGreaterThan(before),
    );
  });

  // A read paused offline is pending but not "loading": it has answered nothing.
  it('never calls the assessment list empty while its read is paused offline', async () => {
    server();
    onlineManager.setOnline(false);
    wrap(<GradesTable searchQuery="" />);

    expect(await screen.findByRole('alert')).toHaveTextContent(LOAD_FAILED);
    expect(screen.queryByText('No assessments yet.')).toBeNull();
    expect(get).not.toHaveBeenCalled();

    act(() => onlineManager.setOnline(true));
    expect(await screen.findByRole('combobox', { name: /Assessment/ })).toBeInTheDocument();
  });

  it('never says nothing is published while the grade read is paused offline', async () => {
    server();
    wrap(<GradesTable searchQuery="" />);
    await screen.findByRole('combobox', { name: /Assessment/ });
    act(() => onlineManager.setOnline(false));
    await choose('Midterm');

    expect(await screen.findByRole('alert')).toHaveTextContent(LOAD_FAILED);
    expect(screen.queryByText('No grade on this assessment is currently published.')).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
    expect(publishedCalls()).toHaveLength(0);

    act(() => onlineManager.setOnline(true));
    expect(await screen.findByText(LEARNER_A)).toBeInTheDocument();
  });

  it('keeps the loaded rows and announces a failed next page', async () => {
    let failNext = true;
    server({
      published: (params) => {
        if (!params.cursor) return Promise.resolve({ data: page([row(LEARNER_A)], LEARNER_A) });
        if (failNext) {
          failNext = false;
          return Promise.reject(refusal(500, 'SYSTEM.INTERNAL'));
        }
        return Promise.resolve({ data: page([row(LEARNER_B)]) });
      },
    });
    wrap(<GradesTable searchQuery="" />);
    await choose('Midterm');
    fireEvent.click(await screen.findByRole('button', { name: 'Load more' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(LOAD_FAILED);
    expect(screen.getByText(LEARNER_A)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText(LEARNER_B)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each([
    [503, 'RELEASE_AUTHORITY_UNAVAILABLE'],
    [404, 'RELEASE.OPERATION.DISABLED'],
    [503, 'RELEASE.AUTHORITY.UNAVAILABLE'],
  ])('says the release does not offer it (%i %s)', async (status, code) => {
    server({ published: () => Promise.reject(refusal(status, code)) });
    wrap(<GradesTable searchQuery="" />);
    await choose('Midterm');

    expect(await screen.findByRole('alert')).toHaveTextContent(NOT_IN_RELEASE);
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });
});

describe('GradesTable — student and guardian sessions (FR-019-AC-003)', () => {
  // A learner or guardian holds no publication grant: the server refuses both
  // reads from the session (backend/src/academic-publication/
  // fr-019.learner-guardian-refusal.spec.ts holds the server half).
  // The component reads no role: a learner and a guardian are the same case here.
  it('shows a learner or guardian session no assessment choice, grade row or value when both reads are refused', async () => {
    const refused = () => Promise.reject(refusal(403, 'ACADEMIC.CAPABILITY.NOT_GRANTED'));
    server({ assessments: refused, published: refused });
    wrap(<GradesTable searchQuery="" />);

    expect(await screen.findByRole('alert')).toHaveTextContent(LOAD_FAILED);
    expect(screen.queryByText('No assessments yet.')).toBeNull();
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByText('Another Learner')).toBeNull();
    expect(screen.queryByText(/\/ 100/)).toBeNull();
    // The list names no learner, role or scope: only the session decides.
    expect(get.mock.calls).toEqual([['/assessments', { params: { limit: 100, publication: 'publish' } }]]);
  });

  it('shows no grade row or value when the server refuses the published read', async () => {
    server({ published: () => Promise.reject(refusal(403, 'ACADEMIC.CAPABILITY.NOT_GRANTED')) });
    wrap(<GradesTable searchQuery="" />);
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(get.mock.calls.map(([url]) => url)).not.toContain('/grades/list');
    await choose('Midterm');

    expect(await screen.findByRole('alert')).toHaveTextContent(LOAD_FAILED);
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByText('Another Learner')).toBeNull();
    expect(screen.queryByText(/\/ 100/)).toBeNull();
  });
});
