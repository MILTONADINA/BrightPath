/**
 * Tests for the page-level useSchoolSettings orchestrator hook.
 * Focus: handleUpdateCalendar must NOT send a client tenant_id to createTerm
 * (the backend CreateTermDto rejects it under forbidNonWhitelisted with a 400).
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const createAcademicYear = vi.fn().mockResolvedValue({ id: 'ay-new' });
const createTerm = vi.fn().mockResolvedValue({ id: 'tm1' });
const academicYears: Array<{ id: string }> = [];

vi.mock('@/hooks/useAcademicData', () => ({
  useAcademicYears: () => ({ data: academicYears }),
  useCreateAcademicYear: () => ({ mutateAsync: createAcademicYear }),
  useCreateTerm: () => ({ mutateAsync: createTerm }),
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
    toastSuccess.mockClear();
    toastError.mockClear();
    academicYears.length = 0;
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

  it('passes tenant_id and status to createAcademicYear (CreateAcademicYearDto accepts both)', async () => {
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
    expect(createAcademicYear.mock.calls[0][0]).toMatchObject({
      name: '2026-2027',
      status: 'active',
      tenant_id: 'ten1',
    });
  });
});
