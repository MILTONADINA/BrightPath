/**
 * R120-31 — INV-TRUTH-001 (an error MUST NOT be rendered as data) and
 * INV-TRUTH-003 (a user-visible control MUST have a real effect).
 *
 * `stats` collapses to all-zeros whenever `filteredData` is empty, and
 * `filteredData` is empty both when the completeness read FAILS and when the
 * terms read fails (which silently disables the completeness query, leaving
 * `isLoading` false). "Incomplete: 0 / Average Completion 0%" is the exam
 * officer's sign-off, so an outage must not be able to print it. Separately,
 * "View Missing" rejected without a catch: the dialog never opened and the
 * button read as inert.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const api = vi.hoisted(() => ({
  fetchTermsForCompleteness: vi.fn(),
  fetchClassesForCompleteness: vi.fn(),
  fetchSubjectsForCompleteness: vi.fn(),
  fetchGradeCompletenessData: vi.fn(),
  fetchMissingGrades: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Exam Officer' }, roles: [{ role: 'exam_officer' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }),
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: api.toastError, info: vi.fn(), warning: vi.fn() } }));

vi.mock('@/lib/api/exams', () => ({
  fetchTermsForCompleteness: api.fetchTermsForCompleteness,
  fetchClassesForCompleteness: api.fetchClassesForCompleteness,
  fetchSubjectsForCompleteness: api.fetchSubjectsForCompleteness,
  fetchGradeCompletenessData: api.fetchGradeCompletenessData,
  fetchMissingGrades: api.fetchMissingGrades,
}));

vi.mock('@/pages/exam/CompletenessFilters', () => ({
  CompletenessFilters: () => <div data-testid="CompletenessFilters" />,
}));

vi.mock('@/pages/exam/CompletenessTable', () => ({
  CompletenessTable: (props: any) => (
    <button type="button" onClick={() => props.onViewMissing(props.filteredData[0])}>
      View missing
    </button>
  ),
}));

import CompletenessCheck from '@/pages/exam/CompletenessCheck';

const ROW = {
  assessment_id: 'a1', assessment_name: 'Mid Term', assessment_type: 'exam',
  class_section_id: 'c1', class_name: 'Form 1A', subject_id: 's1', subject_name: 'Maths',
  total_students: 30, graded_students: 12, completion_rate: 40, is_complete: false,
};

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );

describe('CompletenessCheck outage rendering (R120-31)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.fetchTermsForCompleteness.mockResolvedValue([{ id: 't-1', name: 'Term 1', is_current: true }]);
    api.fetchClassesForCompleteness.mockResolvedValue([]);
    api.fetchSubjectsForCompleteness.mockResolvedValue([]);
    api.fetchGradeCompletenessData.mockResolvedValue([ROW]);
    api.fetchMissingGrades.mockResolvedValue([]);
  });

  it('does not render zeroed sign-off tiles when the completeness read fails', async () => {
    api.fetchGradeCompletenessData.mockRejectedValue(new Error('Request failed with status code 503'));

    wrap(<CompletenessCheck />);

    await waitFor(() => expect(screen.getByRole('button', { name: /retry/i })).toBeTruthy());
    expect(screen.queryByText('Incomplete')).toBeNull();
    expect(screen.queryByText('Average Completion')).toBeNull();
    expect(screen.queryByText('0%')).toBeNull();
  });

  it('does not render zeroed tiles when the TERMS read fails and disables the completeness query', async () => {
    api.fetchTermsForCompleteness.mockRejectedValue(new Error('Request failed with status code 503'));

    wrap(<CompletenessCheck />);

    await waitFor(() => expect(screen.getByRole('button', { name: /retry/i })).toBeTruthy());
    expect(screen.queryByText('Incomplete')).toBeNull();
    expect(api.fetchGradeCompletenessData).not.toHaveBeenCalled();
  });

  it('still renders the real tiles when everything loads', async () => {
    wrap(<CompletenessCheck />);

    // 40% is the single row's completion_rate — the tiles show a measurement.
    await waitFor(() => expect(screen.getByText('40%')).toBeTruthy());
    expect(screen.getByText('Incomplete')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /retry/i })).toBeNull();
  });

  it('reports a failed "View missing" lookup instead of doing nothing', async () => {
    api.fetchMissingGrades.mockRejectedValue(new Error('Request failed with status code 500'));

    wrap(<CompletenessCheck />);

    const btn = await screen.findByRole('button', { name: /view missing/i });
    fireEvent.click(btn);

    await waitFor(() => expect(api.toastError).toHaveBeenCalled());
    // The dialog must stay shut rather than presenting an empty "all grades
    // have been entered" list built from a failed lookup.
    expect(screen.queryByText('All grades have been entered')).toBeNull();
  });
});
