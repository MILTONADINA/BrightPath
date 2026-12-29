/**
 * GradeEntry page (feature 01 rewire). The legacy page tests mocked the old
 * useClassGrades/useGradeStatistics hooks; the page now hosts the versioned
 * lifecycle entry (FR-004/FR-006/FR-018 row tests cover its behaviour). This
 * file keeps the INV-TRUTH-001 guard: no zero grade KPI tiles are rendered.
 */
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
// The teacher's own list (FR-022) is not under test here: not admitted.
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({ useIsOperationAdmitted: () => false }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), put: vi.fn(), post: vi.fn() } }));
vi.mock('@/lib/api/grades/assessments', () => ({ fetchAssessmentById: vi.fn() }));
vi.mock('@/lib/api/teacher-portal', () => ({ teacherPortalService: { getClassRoster: vi.fn() } }));
vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title }: { title?: string }) => <div data-testid="pageheader">{title}</div>,
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="read-error">read-error</div> }));

// No current school: the assigned-assessment picker is absent; these cases use the typed id.
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => null }),
}));
import GradeEntry from '@/pages/grades/GradeEntry';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>,
  );
};

describe('GradeEntry', () => {
  it('renders the page header', () => {
    const { getByTestId } = wrap(<GradeEntry />);
    expect(getByTestId('pageheader')).toBeTruthy();
  });

  it('INV-TRUTH-001: renders no client-computed grade KPI tiles', () => {
    const { queryByText } = wrap(<GradeEntry />);
    expect(queryByText('Average')).toBeNull();
    expect(queryByText(/pass rate/i)).toBeNull();
  });
});
