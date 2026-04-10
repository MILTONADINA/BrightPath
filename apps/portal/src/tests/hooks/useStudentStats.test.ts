import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/grades', () => ({
  fetchStudentStats: vi.fn().mockResolvedValue({
    average: 75,
    total_marks: 750,
    max_marks: 1000,
    subjects: [],
  }),
}));

import { useStudentStats, calculateGrade } from '@/hooks/useStudentStats';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useStudentStats', () => {
  it('returns query result with data and isLoading', () => {
    const { result } = renderHook(() => useStudentStats('s1'), { wrapper });
    expect(result.current).toHaveProperty('data');
    expect(result.current).toHaveProperty('isLoading');
  });

  it('accepts optional classSectionId and termId', () => {
    const { result } = renderHook(
      () => useStudentStats('s1', 'cs1', 'term1'),
      { wrapper }
    );
    expect(result.current).toHaveProperty('data');
  });

  it('is enabled when studentId is provided', () => {
    const { result } = renderHook(() => useStudentStats('s1'), { wrapper });
    expect(result.current.status).not.toBe('disabled');
  });
});

describe('calculateGrade', () => {
  it('returns A for 90 and above', () => {
    expect(calculateGrade(90)).toBe('A');
    expect(calculateGrade(100)).toBe('A');
  });

  it('returns A- for 80–89', () => {
    expect(calculateGrade(80)).toBe('A-');
    expect(calculateGrade(89)).toBe('A-');
  });

  it('returns B+ for 75–79', () => {
    expect(calculateGrade(75)).toBe('B+');
    expect(calculateGrade(79)).toBe('B+');
  });

  it('returns B for 70–74', () => {
    expect(calculateGrade(70)).toBe('B');
  });

  it('returns B- for 65–69', () => {
    expect(calculateGrade(65)).toBe('B-');
  });

  it('returns C+ for 60–64', () => {
    expect(calculateGrade(60)).toBe('C+');
  });

  it('returns C for 55–59', () => {
    expect(calculateGrade(55)).toBe('C');
  });

  it('returns C- for 50–54', () => {
    expect(calculateGrade(50)).toBe('C-');
  });

  it('returns D+ for 45–49', () => {
    expect(calculateGrade(45)).toBe('D+');
  });

  it('returns D for 40–44', () => {
    expect(calculateGrade(40)).toBe('D');
  });

  it('returns D- for 35–39', () => {
    expect(calculateGrade(35)).toBe('D-');
  });

  it('returns E for below 35', () => {
    expect(calculateGrade(34)).toBe('E');
    expect(calculateGrade(0)).toBe('E');
  });
});
