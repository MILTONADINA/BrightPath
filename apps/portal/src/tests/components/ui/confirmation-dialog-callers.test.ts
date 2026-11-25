import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';
import { createElement, type ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AttendanceSessionsTab } from '@/components/attendance/AttendanceSessionsTab';
import { PrincipalTransferSection } from '@/components/settings/PrincipalTransferSection';
import { AssessmentsTab } from '@/components/grades/AssessmentsTab';
import EventsList from '@/components/calendar/EventsList';
import { SubjectsTab } from '@/components/academic/SubjectsTab';
import { CoursesTab } from '@/components/academic/CoursesTab';
import { ProgramsTab } from '@/components/academic/ProgramsTab';
import { AcademicYearsTab } from '@/components/academic/AcademicYearsTab';
import { TermsTab } from '@/components/academic/TermsTab';
import { TeacherAssignmentsTab } from '@/components/staff/TeacherAssignmentsTab';
import { ManageSlotsTab } from '@/components/timetable/ManageSlotsTab';
import AssetManagementPage from '@/pages/admin/AssetManagement';

/**
 * Round-12: each caller whose mutation onError already toasts must pass
 * `errorReported` to ConfirmationDialog, otherwise a failed confirm toasts twice.
 *
 * Behavioural: each caller is rendered for real, and the props of every
 * ConfirmationDialog in its rendered tree are observed through a recording
 * double. A caller that drops `errorReported` fails on its own row.
 */
const rendered = vi.hoisted(() => [] as Array<{ errorReported?: boolean }>);

vi.mock('@/components/ui/confirmation-dialog', () => ({
  ConfirmationDialog: (props: { errorReported?: boolean }) => {
    rendered.push(props);
    return null;
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
    isLoading: false,
    user: { id: 'u1' },
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

// Data hooks resolve to empty, idle results so each caller reaches its real render tree.
const { idleMutation } = vi.hoisted(() => ({
  idleMutation: () => ({ mutateAsync: vi.fn(), mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/hooks/usePrincipalTransfer', () => ({
  useCurrentTransferRequest: () => ({ data: null, isLoading: false, error: null }),
  useCreateTransferRequest: idleMutation,
  useCancelTransferRequest: idleMutation,
  transferCreationAvailable: false,
}));

vi.mock('@/hooks/useCalendarEvents', () => ({
  useCalendarEvents: () => ({ data: [], isLoading: false, error: null, refetch: vi.fn() }),
  useDeleteCalendarEvent: idleMutation,
}));

vi.mock('@/hooks/useSubjectCatalog', () => ({
  useSubjects: () => ({ data: [], isLoading: false, error: null, refetch: vi.fn() }),
  useCreateSubject: idleMutation,
  useUpdateSubject: idleMutation,
  useDeleteSubject: idleMutation,
}));

vi.mock('@/hooks/useAcademicData', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useAcademicData')>()),
  useCoursePage: () => ({
    data: { data: [], meta: { total: 0, page: 1, limit: 25, hasMore: false } },
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
  usePrograms: () => ({ data: [], isLoading: false, error: null, refetch: vi.fn() }),
  useTerms: () => ({ data: [], isLoading: false, error: null, refetch: vi.fn() }),
  useAcademicYears: () => ({ data: [], isLoading: false, error: null, refetch: vi.fn() }),
}));

vi.mock('@/hooks/useCountryPreset', () => ({
  useCountryPreset: () => ({ getEducationLevels: () => [] }),
}));

const CALLERS: Array<[string, () => ReactElement]> = [
  ['components/attendance/AttendanceSessionsTab.tsx', () => createElement(AttendanceSessionsTab)],
  ['components/settings/PrincipalTransferSection.tsx', () => createElement(PrincipalTransferSection)],
  ['components/grades/AssessmentsTab.tsx', () => createElement(AssessmentsTab)],
  ['components/calendar/EventsList.tsx', () => createElement(EventsList, { selectedDate: new Date('2026-01-15') })],
  ['components/academic/SubjectsTab.tsx', () => createElement(SubjectsTab)],
  ['components/academic/CoursesTab.tsx', () => createElement(CoursesTab)],
  ['components/academic/ProgramsTab.tsx', () => createElement(ProgramsTab)],
  ['components/academic/AcademicYearsTab.tsx', () => createElement(AcademicYearsTab)],
  ['components/academic/TermsTab.tsx', () => createElement(TermsTab)],
  // components/staff/StaffDirectoryTab.tsx no longer renders a ConfirmationDialog:
  // DELETE /staff/:id is contained by feature-16 FR-001, so the delete confirm was
  // removed with the route in 32d1915c4a and there is no errorReported to wire.
  ['components/staff/TeacherAssignmentsTab.tsx', () => createElement(TeacherAssignmentsTab)],
  ['components/timetable/ManageSlotsTab.tsx', () => createElement(ManageSlotsTab)],
  ['pages/admin/AssetManagement.tsx', () => createElement(AssetManagementPage)],
];

afterEach(() => {
  cleanup();
  rendered.length = 0;
});

describe('ConfirmationDialog errorReported wiring', () => {
  it.each(CALLERS)('%s passes errorReported to every ConfirmationDialog', async (_file, element) => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      createElement(
        QueryClientProvider,
        { client: qc },
        createElement(MemoryRouter, null, element()),
      ),
    );
    // Callers render their dialog only after their data query leaves the loading state.
    await waitFor(() => expect(rendered.length).toBeGreaterThan(0), { timeout: 3000 });
    for (const props of rendered) {
      expect(props.errorReported).toBe(true);
    }
  });
});
