/**
 * Tests for the page-level useSchoolSettings orchestrator hook.
 * Focus: handleUpdateCalendar must NOT send a client tenant_id to createTerm
 * (the backend CreateTermDto rejects it under forbidNonWhitelisted with a 400).
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const createAcademicYear = vi.fn().mockResolvedValue({ id: 'ay-new' });
const createTerm = vi.fn().mockResolvedValue({ id: 'tm1' });
const updateTerm = vi.fn().mockResolvedValue({ id: 'tm1' });
const academicYears: Array<{ id: string }> = [];
const existingTerms: Array<Record<string, unknown>> = [];

vi.mock('@/hooks/useAcademicData', () => ({
  useAcademicYears: () => ({ data: academicYears, isLoading: false }),
  useCreateAcademicYear: () => ({ mutateAsync: createAcademicYear }),
  useCreateTerm: () => ({ mutateAsync: createTerm }),
  // INV-TRUTH-002: the terms editor is now hydrated from the tenant's real
  // terms instead of three invented literals, so the hook reads them.
  useTerms: () => ({ data: existingTerms, isLoading: false }),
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

const toastSuccess = vi.fn();
const toastError = vi.fn();
vi.mock('sonner', () => ({ toast: { success: (...a: unknown[]) => toastSuccess(...a), error: (...a: unknown[]) => toastError(...a) } }));

import { useSchoolSettings } from '@/pages/admin/hooks/useSchoolSettings';

describe('useSchoolSettings — handleUpdateCalendar', () => {
  beforeEach(() => {
    createAcademicYear.mockClear();
    createTerm.mockClear();
    updateTerm.mockClear();
    toastSuccess.mockClear();
    toastError.mockClear();
    academicYears.length = 0;
    existingTerms.length = 0;
  });

  it('creates terms WITHOUT a client tenant_id (backend stamps it from JWT)', async () => {
    academicYears.push({ id: 'ay1' });
    const { result } = renderHook(() => useSchoolSettings());

    act(() => {
      result.current.setTerms([
        { termNumber: 1, name: 'Term 1', startDate: '2026-01-15', endDate: '2026-04-10' },
      ]);
    });

    await act(async () => {
      await result.current.handleUpdateCalendar();
    });

    expect(createTerm).toHaveBeenCalledTimes(1);
    const payload = createTerm.mock.calls[0][0];
    expect(payload).not.toHaveProperty('tenant_id');
    expect(payload).toMatchObject({
      name: 'Term 1',
      number: 1,
      start_date: '2026-01-15',
      end_date: '2026-04-10',
      academic_year_id: 'ay1',
      is_current: true,
    });
    expect(toastSuccess).toHaveBeenCalledWith('Academic calendar updated');
  });

  it('surfaces the real error message when a mutation rejects', async () => {
    academicYears.push({ id: 'ay1' });
    createTerm.mockRejectedValueOnce(new Error('Backend says no'));
    const { result } = renderHook(() => useSchoolSettings());

    act(() => {
      result.current.setTerms([
        { termNumber: 1, name: 'Term 1', startDate: '2026-01-15', endDate: '2026-04-10' },
      ]);
    });

    await act(async () => {
      await result.current.handleUpdateCalendar();
    });

    expect(toastError).toHaveBeenCalledWith('Backend says no');
  });

  it('passes only authored calendar fields to the academic-year mutation boundary', async () => {
    const { result } = renderHook(() => useSchoolSettings());

    act(() => {
      result.current.setAcademicYearName('2026-2027');
      result.current.setTerms([
        { termNumber: 1, name: 'Term 1', startDate: '2026-01-15', endDate: '2026-04-10' },
      ]);
    });

    await act(async () => {
      await result.current.handleUpdateCalendar();
    });

    expect(createAcademicYear).toHaveBeenCalledTimes(1);
    expect(createAcademicYear.mock.calls[0][0]).toEqual({
      name: '2026-2027',
      start_date: '2026-01-15',
      end_date: '2026-04-10',
      is_current: true,
    });
  });

  it('reuses the newly-created year id for terms on first setup (no empty academic_year_id)', async () => {
    // Brand-new school: academicYears is empty, so selectedYear is undefined.
    // The term must be posted with the id returned by createAcademicYear,
    // NOT an empty string (which CreateTermDto @IsUUID() would 400 on).
    createAcademicYear.mockResolvedValueOnce({ id: 'ay-fresh' });
    const { result } = renderHook(() => useSchoolSettings());

    act(() => {
      result.current.setAcademicYearName('2026-2027');
      result.current.setTerms([
        { termNumber: 1, name: 'Term 1', startDate: '2026-01-15', endDate: '2026-04-10' },
      ]);
    });

    await act(async () => {
      await result.current.handleUpdateCalendar();
    });

    expect(createTerm).toHaveBeenCalledTimes(1);
    const payload = createTerm.mock.calls[0][0];
    expect(payload.academic_year_id).toBe('ay-fresh');
    expect(payload.academic_year_id).not.toBe('');
    expect(toastSuccess).toHaveBeenCalledWith('Academic calendar updated');
    expect(toastError).not.toHaveBeenCalled();
  });

  it('guards: no year and no name posts no terms and warns the user', async () => {
    // No existing year, no name typed -> cannot resolve a UUID. Must not POST
    // a term with an empty academic_year_id.
    const { result } = renderHook(() => useSchoolSettings());

    act(() => {
      result.current.setTerms([
        { termNumber: 1, name: 'Term 1', startDate: '2026-01-15', endDate: '2026-04-10' },
      ]);
    });

    await act(async () => {
      await result.current.handleUpdateCalendar();
    });

    expect(createAcademicYear).not.toHaveBeenCalled();
    expect(createTerm).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith('Create an academic year first');
  });
});
