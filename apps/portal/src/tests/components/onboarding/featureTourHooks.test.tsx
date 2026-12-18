import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
  };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

import { useStudentTour, useParentTour } from '@/components/onboarding/featureTourHooks';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={qc}>
    <MemoryRouter>
      {children}
    </MemoryRouter>
  </QueryClientProvider>
);

describe('useStudentTour', () => {
  it('returns an array of steps', () => {
    const { result } = renderHook(() => useStudentTour(), { wrapper });
    expect(Array.isArray(result.current)).toBe(true);
  });

  it('returns at least one step', () => {
    const { result } = renderHook(() => useStudentTour(), { wrapper });
    expect(result.current.length).toBeGreaterThan(0);
  });

  it('first step has title and content', () => {
    const { result } = renderHook(() => useStudentTour(), { wrapper });
    const first = result.current[0];
    expect(first.title).toBeTruthy();
    expect(first.content).toBeTruthy();
  });

  it('includes a Welcome step', () => {
    const { result } = renderHook(() => useStudentTour(), { wrapper });
    const welcomeStep = result.current.find(s => s.title === 'Welcome!');
    expect(welcomeStep).toBeTruthy();
  });

  it('includes a step about Grades', () => {
    const { result } = renderHook(() => useStudentTour(), { wrapper });
    const gradesStep = result.current.find(s => s.title === 'View Grades');
    expect(gradesStep).toBeTruthy();
  });

  it('grades step has an action', () => {
    const { result } = renderHook(() => useStudentTour(), { wrapper });
    const gradesStep = result.current.find(s => s.title === 'View Grades');
    expect(gradesStep?.action).toBeTruthy();
    expect(gradesStep?.action?.label).toBe('View My Grades');
  });

  it('grades step action onClick is a function', () => {
    const { result } = renderHook(() => useStudentTour(), { wrapper });
    const gradesStep = result.current.find(s => s.title === 'View Grades');
    expect(typeof gradesStep?.action?.onClick).toBe('function');
  });

  it('includes Check Attendance step', () => {
    const { result } = renderHook(() => useStudentTour(), { wrapper });
    const attendanceStep = result.current.find(s => s.title === 'Check Attendance');
    expect(attendanceStep).toBeTruthy();
  });

  it('includes Fee Payments step', () => {
    const { result } = renderHook(() => useStudentTour(), { wrapper });
    const feeStep = result.current.find(s => s.title === 'Fee Payments');
    expect(feeStep).toBeTruthy();
  });

  it('last step has no action', () => {
    const { result } = renderHook(() => useStudentTour(), { wrapper });
    const last = result.current[result.current.length - 1];
    expect(last.action).toBeUndefined();
  });
});

describe('useParentTour', () => {
  it('returns an array of steps', () => {
    const { result } = renderHook(() => useParentTour(), { wrapper });
    expect(Array.isArray(result.current)).toBe(true);
  });

  it('returns at least one step', () => {
    const { result } = renderHook(() => useParentTour(), { wrapper });
    expect(result.current.length).toBeGreaterThan(0);
  });

  it('first step is a Welcome step for Parent/Guardian', () => {
    const { result } = renderHook(() => useParentTour(), { wrapper });
    const first = result.current[0];
    expect(first.title).toContain('Welcome');
    expect(first.content).toContain('education');
  });

  it('includes Academic Progress step', () => {
    const { result } = renderHook(() => useParentTour(), { wrapper });
    const academicStep = result.current.find(s => s.title === 'Academic Progress');
    expect(academicStep).toBeTruthy();
  });

  it('includes Fee Management step', () => {
    const { result } = renderHook(() => useParentTour(), { wrapper });
    const feeStep = result.current.find(s => s.title === 'Fee Management');
    expect(feeStep).toBeTruthy();
  });

  it('fee management step has action', () => {
    const { result } = renderHook(() => useParentTour(), { wrapper });
    const feeStep = result.current.find(s => s.title === 'Fee Management');
    expect(feeStep?.action).toBeTruthy();
    expect(feeStep?.action?.label).toBe('View Fees');
  });

  it('includes Communication step', () => {
    const { result } = renderHook(() => useParentTour(), { wrapper });
    const commStep = result.current.find(s => s.title === 'Communication');
    expect(commStep).toBeTruthy();
  });

  it('all steps have title and content', () => {
    const { result } = renderHook(() => useParentTour(), { wrapper });
    expect(result.current.length).toBeGreaterThan(0);
    result.current.forEach(step => {
      expect(step.title).toBeTruthy();
      expect(step.content).toBeTruthy();
    });
  });
});
