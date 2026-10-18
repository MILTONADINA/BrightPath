/**
 * INV-TRUTH-002 regression guard for the School Settings academic tab.
 *
 * The terms editor state was three hardcoded literals — Term 1 / Term 2 /
 * Term 3, blank dates — with no hydration path anywhere in the file. A school
 * with two or four already-configured terms was shown three terms it had never
 * authored, with a blank academic-year name; filling in dates and pressing
 * "Update Academic Calendar" then CREATED three brand-new terms.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';

const createAcademicYear = vi.fn().mockResolvedValue({ id: 'ay-new' });
const createTerm = vi.fn().mockResolvedValue({ id: 'tm-new' });
const updateTerm = vi.fn().mockResolvedValue({ id: 'tm1' });

let academicYears: Array<Record<string, unknown>> = [];
let terms: Array<Record<string, unknown>> = [];
let yearsLoading = false;
let termsLoading = false;

vi.mock('@/hooks/useAcademicData', () => ({
  useAcademicYears: () => ({ data: academicYears, isLoading: yearsLoading }),
  useCreateAcademicYear: () => ({ mutateAsync: createAcademicYear }),
  useCreateTerm: () => ({ mutateAsync: createTerm }),
  useTerms: () => ({ data: terms, isLoading: termsLoading }),
  useUpdateTerm: () => ({ mutateAsync: updateTerm }),
}));

vi.mock('@/pages/admin/hooks/useSchoolSettingsProfile', () => ({
  useSchoolSettingsProfile: () => ({}),
}));
vi.mock('@/pages/admin/hooks/useSchoolSettingsConfig', () => ({
  useSchoolSettingsConfig: () => ({}),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 'ten1' } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { useSchoolSettings } from '@/pages/admin/hooks/useSchoolSettings';

describe('useSchoolSettings — terms hydration (INV-TRUTH-002)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    academicYears = [];
    terms = [];
    yearsLoading = false;
    termsLoading = false;
  });

  it("shows the tenant's OWN terms, not three invented ones", async () => {
    academicYears = [
      { id: 'ay1', name: '2026/2027', is_current: true },
      { id: 'ay0', name: '2025/2026', is_current: false },
    ];
    terms = [
      { id: 't2', number: 2, name: 'Second Semester', start_date: '2026-05-04', end_date: '2026-08-14' },
      { id: 't1', number: 1, name: 'First Semester', start_date: '2026-01-06T00:00:00.000Z', end_date: '2026-04-17T00:00:00.000Z' },
    ];

    const { result } = renderHook(() => useSchoolSettings());

    await waitFor(() => expect(result.current.terms).toHaveLength(2));
    expect(result.current.terms.map((t) => t.name)).toEqual([
      'First Semester',
      'Second Semester',
    ]);
    expect(result.current.terms[0]).toMatchObject({
      id: 't1',
      termNumber: 1,
      startDate: '2026-01-06',
      endDate: '2026-04-17',
    });
    // and the year name is the tenant's current year, not blank
    expect(result.current.academicYearName).toBe('2026/2027');
    expect(result.current.selectedYear).toMatchObject({ id: 'ay1' });
  });

  it('EDITS an existing term instead of creating a duplicate', async () => {
    academicYears = [{ id: 'ay1', name: '2026/2027', is_current: true }];
    terms = [
      { id: 't1', number: 1, name: 'Term 1', start_date: '2026-01-06', end_date: '2026-04-17' },
    ];

    const { result } = renderHook(() => useSchoolSettings());
    await waitFor(() => expect(result.current.terms).toHaveLength(1));

    await act(async () => {
      await result.current.handleUpdateCalendar();
    });

    expect(createTerm).not.toHaveBeenCalled();
    expect(updateTerm).toHaveBeenCalledWith({
      id: 't1',
      data: { name: 'Term 1', start_date: '2026-01-06', end_date: '2026-04-17' },
    });
  });

  it('renders NO term rows while the academic reads are still in flight', () => {
    academicYears = [{ id: 'ay1', name: '2026/2027', is_current: true }];
    terms = [];
    termsLoading = true;

    const { result } = renderHook(() => useSchoolSettings());

    expect(result.current.terms).toEqual([]);
    expect(result.current.isLoadingAcademic).toBe(true);
  });

  it('shows a configured year with zero terms as zero terms, not as three', async () => {
    academicYears = [{ id: 'ay1', name: '2026/2027', is_current: true }];
    terms = [];

    const { result } = renderHook(() => useSchoolSettings());

    await waitFor(() => expect(result.current.academicYearName).toBe('2026/2027'));
    expect(result.current.terms).toEqual([]);
  });

  it('offers a blank scaffold only when the tenant has no calendar at all', async () => {
    academicYears = [];
    terms = [];

    const { result } = renderHook(() => useSchoolSettings());

    await waitFor(() => expect(result.current.terms).toHaveLength(3));
    expect(result.current.terms.every((t) => t.startDate === '' && t.endDate === '')).toBe(true);
    expect(result.current.terms.every((t) => t.id === undefined)).toBe(true);
    expect(result.current.academicYearName).toBe('');
  });
});
