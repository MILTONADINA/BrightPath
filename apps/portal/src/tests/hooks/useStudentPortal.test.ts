import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/student-portal', () => ({
  studentPortalService: {
    getStudentProfile: vi.fn().mockResolvedValue({ id: 's1', name: 'Alice' }),
    getCoursesCount: vi.fn().mockResolvedValue(5),
    getRecentGrades: vi.fn().mockResolvedValue([]),
    getStudentGrades: vi.fn().mockResolvedValue([]),
    getStudentInvoices: vi.fn().mockResolvedValue([]),
    getTerms: vi.fn().mockResolvedValue([]),
    getStudentPayments: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    user: { id: 'u1' },
  }),
}));

import {
  useStudentProfile,
  useStudentCoursesCount,
  useStudentRecentGrades,
  useStudentGrades,
  useStudentInvoices,
  useStudentTerms,
  useStudentPayments,
} from '@/hooks/useStudentPortal';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useStudentProfile', () => {
  it('returns query result with data and isLoading', () => {
    const { result } = renderHook(() => useStudentProfile(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useStudentCoursesCount', () => {
  it('returns query result when studentId provided', () => {
    const { result } = renderHook(() => useStudentCoursesCount('s1'), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when studentId is undefined', () => {
    const { result } = renderHook(() => useStudentCoursesCount(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useStudentRecentGrades', () => {
  it('returns query result when studentId provided', () => {
    const { result } = renderHook(() => useStudentRecentGrades('s1'), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('is disabled when studentId is undefined', () => {
    const { result } = renderHook(() => useStudentRecentGrades(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useStudentGrades', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useStudentGrades('s1'), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('accepts optional termId', () => {
    const { result } = renderHook(() => useStudentGrades('s1', 'term1'), { wrapper });
    expect(result.current).toHaveProperty('data');
  });
});

describe('useStudentInvoices', () => {
  it('returns query result when studentId provided', () => {
    const { result } = renderHook(() => useStudentInvoices('s1'), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useStudentTerms', () => {
  it('returns query result', () => {
    const { result } = renderHook(() => useStudentTerms(), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });
});

describe('useStudentPayments', () => {
  it('is disabled when invoices is undefined', () => {
    const { result } = renderHook(() => useStudentPayments(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('is disabled when invoices array is empty', () => {
    const { result } = renderHook(() => useStudentPayments([]), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });

  it('returns query result when invoices provided', () => {
    const { result } = renderHook(
      () =>
        useStudentPayments([
          {
            id: 'inv1',
            invoice_number: 'INV-001',
            currency: 'KES',
            total_amount: '1000.00',
            paid_amount: '0.00',
            status: 'pending',
            due_date: '2026-02-01',
            created_at: '2026-01-01',
            description: null,
            terms: null,
            academic_years: null,
          },
        ]),
      { wrapper }
    );
    expect(result.current).toHaveProperty('data');
  });
});
