/**
 * PG-90-1 / PG-90-2: the screens that depended on unpublished grades operations
 * say "not available", and the real wrappers and hooks send no such request.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toHaveNoViolations } from 'jest-axe';
import type { ReactElement } from 'react';
import { axe } from '../a11y/axe-helper';

expect.extend(toHaveNoViolations);

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, isLoading: false }),
}));

import CourseCreditsPage from '@/pages/academic/CourseCreditsPage';
import MeanScoresDashboard from '@/pages/hod/MeanScoresDashboard';
import GradesTable from '@/components/assessments/GradesTable';
import { HODDashboard } from '@/components/department-head/HODDashboard';
import {
  computeMeanScoresRPC, createTranscriptRequest, fetchGradesWithRelations,
  fetchMeanScores, fetchTranscriptRequests, updateTranscriptStatus,
} from '@/lib/api/grades';

const UNPUBLISHED = /transcripts\/requests|mean-scores|grades\/list/;
const requested = () => [api.get, api.post, api.patch, api.put, api.delete]
  .flatMap((method) => method.mock.calls.map((call) => String(call[0])));
const show = (ui: ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>,
);

beforeEach(() => {
  Object.values(api).forEach((method) => method.mockReset().mockResolvedValue({ data: [] }));
  api.get.mockImplementation((url: string) => Promise.resolve(
    url.includes('enrollments') ? { data: { data: [], meta: { total: 0, nextCursor: null } } } : { data: [] },
  ));
});

describe('unpublished grades wrappers (PG-90-1)', () => {
  it.each<[string, () => Promise<unknown>]>([
    ['fetchTranscriptRequests', () => fetchTranscriptRequests('s1')],
    ['createTranscriptRequest', () => createTranscriptRequest({ student_id: 's1', transcript_type: 'official' })],
    ['updateTranscriptStatus', () => updateTranscriptStatus('r1', { status: 'ready' })],
    ['fetchMeanScores', () => fetchMeanScores('c1', 't1')],
    ['computeMeanScoresRPC', () => computeMeanScoresRPC('c1', 't1')],
    ['fetchGradesWithRelations', () => fetchGradesWithRelations('kid')],
  ])('%s refuses with a stable code and sends nothing', async (_name, call) => {
    await expect(call()).rejects.toMatchObject({ code: 'GRADES.OPERATION_NOT_PUBLISHED' });
    expect(requested()).toEqual([]);
  });
});

describe('screens say not available (PG-90-2)', () => {
  it('course credits keeps enrollments and GPA and marks transcript requests not available', async () => {
    const { container } = show(<CourseCreditsPage />);
    // Keyboard only: Tab into the tab list, arrow to Transcripts, activate.
    await screen.findByRole('tab', { name: 'Transcripts' });
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{Enter}');
    expect(screen.getByRole('tab', { name: 'Transcripts' })).toHaveFocus();
    expect(screen.getByRole('alert')).toHaveTextContent('Transcript requests are not available');
    expect(screen.queryByText('No transcripts')).toBeNull();
    expect(screen.queryByText('No transcript requests have been made.')).toBeNull();
    expect(screen.getByTestId('transcript-count')).toHaveTextContent('Not available');
    expect(screen.getByRole('heading', { level: 1, name: 'Course Credits' })).toBeInTheDocument();
    expect(requested()).toContain('/grades/students/u1/gpa/current');
    expect(requested().filter((url) => UNPUBLISHED.test(url))).toEqual([]);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('mean scores shows only the not-available state, with no form, figures or request', async () => {
    const { container } = show(<MeanScoresDashboard />);
    expect(screen.getByRole('heading', { level: 1, name: 'Mean Scores Dashboard' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Mean scores are not available');
    expect(screen.queryByText(/coming soon/i)).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByText(/%/)).toBeNull();
    expect(requested()).toEqual([]);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('the department head panel shows no sample figures and sends nothing', async () => {
    const { container } = show(<HODDashboard />);
    expect(screen.getByRole('alert')).toHaveTextContent('Department mean scores are not available');
    expect(screen.queryByText(/%|Form 1A|Mathematics|Loading/)).toBeNull();
    expect(requested()).toEqual([]);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('the grades list says not available instead of failing or showing an empty table', async () => {
    const { container } = show(<GradesTable searchQuery="kid" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('This grades list is not available');
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByText(/No grades found|Grades unavailable/)).toBeNull();
    expect(requested().filter((url) => UNPUBLISHED.test(url))).toEqual([]);
    expect(await axe(container)).toHaveNoViolations();
  });
});
