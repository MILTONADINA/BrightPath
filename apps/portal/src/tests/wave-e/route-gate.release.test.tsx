/**
 * Feature 41 FR-010 route gate (AC2 to AC4) on the real route tables, the real
 * RBACRoute, useCapabilities and projection store, in a release build. A route
 * mounts its screen exactly when the live projection admits every opening
 * operation; roles never open it. Uncatalogued operations get a fixture
 * requirement here ("as if catalogued") so admission can be driven.
 */
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Outlet, Route, Routes, useLocation, useRoutes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  const state = {
    roles: [] as { role: string }[], profile: null as { id: string; tenant_id: string } | null,
    loading: false, mounted: [] as string[], requests: [] as string[],
    admitted: [] as string[], answer: 'ready' as 'ready' | 'pending' | 'fail' | 'no-authority',
  };
  const refresh = vi.fn(async () => undefined);
  const logged = vi.fn(async (..._call: string[]) => undefined);
  const page = (name: string) => ({ default: () => { state.mounted.push(name); return <p>screen {name}</p>; } });
  const fixtures = <T extends Record<string, { operations: Readonly<Record<string, string | null>> }>>(all: T): T =>
    Object.fromEntries(Object.entries(all).map(([href, d]) => [href, {
      ...d,
      operations: Object.fromEntries(Object.entries(d.operations).map(([name, r]) => [name, r ?? `FX:${name}`])),
    }])) as T;
  return { state, refresh, logged, page, fixtures };
});

vi.mock('@/components/navigation/capability-projection/teacherDeclarations.teaching', async (original) => {
  const mod = await original<Record<string, never>>();
  return { TEACHING_DECLARATIONS: h.fixtures(mod.TEACHING_DECLARATIONS) };
});
vi.mock('@/components/navigation/capability-projection/teacherDeclarations.shared', async (original) => {
  const mod = await original<Record<string, never>>();
  return { SHARED_DECLARATIONS: h.fixtures(mod.SHARED_DECLARATIONS) };
});
vi.mock('@/components/navigation/capability-projection/teacherDeclarations.records', async (original) => {
  const mod = await original<Record<string, never>>();
  return { RECORDS_DECLARATIONS: h.fixtures(mod.RECORDS_DECLARATIONS) };
});
vi.mock('@/components/navigation/capability-projection/teacherDeclarations.detail', async (original) => {
  const mod = await original<Record<string, never>>();
  return { DETAIL_DECLARATIONS: h.fixtures(mod.DETAIL_DECLARATIONS) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' }, roles: h.state.roles, profile: h.state.profile, isLoading: h.state.loading,
    refreshUserData: h.refresh, hasRole: (role: string) => h.state.roles.some((r) => r.role === role),
  }),
}));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: async () => true, isLoading: false }) }));
vi.mock('@/lib/api/hod', () => ({ fetchHodCapabilities: async () => ({}) }));
vi.mock('@/hooks/useOnboardingStatus', () => ({
  useOnboardingStatus: () => ({ isLoading: false, shouldRedirect: false, redirectPath: null, error: null, refetch: () => undefined }),
}));
vi.mock('@/lib/auth/password-change-response-guard', () => ({ subscribeToForcedPasswordChange: () => () => undefined }));
vi.mock('@/lib/api/profile', () => ({ fetchPasswordChangeStatus: async () => ({ must_change_password: false }) }));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: h.logged }));
vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (url: string) => {
      h.state.requests.push(url);
      if (h.state.answer === 'pending') return new Promise(() => undefined);
      if (h.state.answer === 'fail') return Promise.reject(new Error('offline'));
      const admitted = h.state.answer === 'ready';
      return Promise.resolve({ data: {
        release_state: admitted ? 'ADMITTED' : 'AUTHORITY_UNAVAILABLE', reason_code: 'x', surface: 'portal',
        items: h.state.admitted.map((operation_id) => ({ operation_id, release_state: 'ADMITTED' })),
        meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
      } });
    },
  },
}));
vi.mock('@/components/layout/RoleBasedLayout', () => ({ RoleBasedLayout: () => <Outlet /> }));

vi.mock('@/pages/teacher/TeacherHome', () => h.page('TeacherHome'));
vi.mock('@/pages/teacher/MyClasses', () => h.page('MyClasses'));
vi.mock('@/pages/teacher/TeacherAttendance', () => h.page('TeacherAttendance'));
vi.mock('@/pages/teacher/TeacherAssessments', () => h.page('TeacherAssessments'));
vi.mock('@/pages/teacher/GradeEntry', () => h.page('GradeEntry'));
vi.mock('@/pages/teacher/GradeEntryDetail', () => h.page('GradeEntryDetail'));
vi.mock('@/pages/teacher/Materials', () => h.page('Materials'));
vi.mock('@/pages/teacher/TeacherTimetable', () => h.page('TeacherTimetable'));
vi.mock('@/pages/teacher/TeacherMessages', () => h.page('TeacherMessages'));
vi.mock('@/pages/teacher/TeacherAnalytics', () => h.page('TeacherAnalytics'));
vi.mock('@/pages/attendance/ConfiguredSessionMark', () => h.page('ConfiguredSessionMark'));
vi.mock('@/pages/grades/GradeEntry', () => h.page('ClassGradeEntry'));
vi.mock('@/pages/academic/AssessmentDefinitionsPage', () => h.page('AssessmentDefinitionsPage'));
vi.mock('@/pages/attendance/AttendanceTracker', () => h.page('AttendanceTracker'));
vi.mock('@/pages/grades/GradesManager', () => h.page('GradesManager'));
vi.mock('@/pages/Dashboard', () => h.page('Dashboard'));
vi.mock('@/pages/Students', () => h.page('Students'));

import { ProtectedRoute } from '@/components/ProtectedRoute';
import { teacherRoutes } from '@/routes/teacher.routes';
import { sharedRoutes } from '@/routes/shared.routes';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import { TeacherEntryGate } from '@/components/navigation/capability-projection/TeacherEntryGate';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import { useSessionManager } from '@/contexts/useSessionManager';
import { roleCapabilities } from '../portal-navigation/screen-operations.mjs';
import { resolve as resolvePath } from 'node:path';

function Table() {
  return useRoutes([...teacherRoutes, ...sharedRoutes]);
}
const wrap = (node: React.ReactNode, path = '/') => (
  <QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={[path]}>{node}</MemoryRouter>
  </QueryClientProvider>
);
const open = (path: string) => render(wrap(<Table />, path));

const as = (...roles: string[]) => {
  h.state.roles = roles.map((role) => ({ role }));
  h.state.profile = { id: 'u1', tenant_id: 't1' };
};
/** The requirement a fixture-catalogued opening operation asks for. */
const fx = (...names: string[]) => names.map((name) => `FX:${name}`);

/**
 * [address, screen, role that owns the address, requirements of its opening operations]. Screens the release
 * screen list leaves out (release/enabled-screens.ts) are refused by the route guard before any gate.
 */
const ROUTES: [string, string, string, string[]][] = [
  ['/teacher/home', 'TeacherHome', 'teacher', fx('StaffByUserController_findByUserId', 'TeacherClassesController_getTeacherClasses', 'TimetableEntriesController_getTeacherSchedule')],
  ['/teacher/attendance', 'TeacherAttendance', 'teacher', fx('TimetableEntriesController_getTeacherSchedule')],
  ['/teacher/attendance/configured', 'ConfiguredSessionMark', 'teacher', ['BP-ATTENDANCE-POLICY-001', ...fx('AttendanceMarkableClassesController_findMarkableClasses')]],
  ['/attendance/configured/mark', 'ConfiguredSessionMark', 'admin', ['BP-ATTENDANCE-POLICY-001', ...fx('AttendanceMarkableClassesController_findMarkableClasses')]],
  ['/teacher/assessments', 'TeacherAssessments', 'teacher', fx('AssessmentsReadController_findAll')],
  ['/teacher/grade-entry', 'GradeEntry', 'teacher', fx('TimetableEntriesController_getTeacherSchedule', 'AssessmentsReadController_findAll')],
  ['/teacher/grade-entry/a1', 'GradeEntryDetail', 'teacher', fx('AssessmentsReadController_findOne', 'TeacherAssessmentsController_getAssessmentRoster')],
  ['/grades/class-entry', 'ClassGradeEntry', 'teacher', ['BP-GRADE-DRAFT-001']],
  ['/students', 'Students', 'admin', fx('StudentsController_findAll', 'StudentsController_getStats')],
  ['/attendance/tracker', 'AttendanceTracker', 'admin', fx('AttendanceController_findAllRecords')],
  ['/academic/assessment-definitions', 'AssessmentDefinitionsPage', 'admin', fx('AcademicAssessmentAssignmentsController_school')],
  ['/grades/manager', 'GradesManager', 'admin', fx('AssessmentsReadController_findAll')],
  ['/dashboard', 'Dashboard', 'admin', []],
];
const GATED = ROUTES.filter(([, , , requirements]) => requirements.length > 0);

const notAvailable = () => screen.findByRole('heading', { level: 1, name: 'Not available' });
const COPY = "This is not available in your school's release.";

beforeEach(() => { vi.stubEnv('MODE', 'production'); });
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.stubEnv('MODE', 'test');
  __resetProjectionStoreForTests();
  h.refresh.mockClear();
  h.logged.mockClear();
  Object.assign(h.state, { roles: [], profile: null, loading: false, mounted: [], requests: [], admitted: [], answer: 'ready' });
});

describe('AC2: a route mounts exactly when every opening operation is admitted', () => {
  it.each(ROUTES)('%s mounts for the %s role that holds the admission', async (path, name, role, requirements) => {
    as(role);
    h.state.admitted = requirements;
    open(path);
    expect(await screen.findByText(`screen ${name}`)).toBeTruthy();
  });

  it.each(ROUTES)('%s mounts for a teacher who also administers, whatever the labels', async (path, name, _role, requirements) => {
    as('teacher', 'admin');
    h.state.admitted = requirements;
    open(path);
    expect(await screen.findByText(`screen ${name}`)).toBeTruthy();
  });

  it.each(GATED)('%s shows not-available to a person without the admission', async (path, _name, role) => {
    as(role);
    open(path);
    expect(await notAvailable()).toBeTruthy();
    expect(screen.getByRole('status')).toHaveTextContent(COPY);
    expect(h.state.mounted).toEqual([]);
  });

  it.each(GATED.filter(([, , , r]) => r.length > 1))('%s stays closed when one opening operation is missing', async (path, _name, role, requirements) => {
    as(role);
    h.state.admitted = requirements.slice(1);
    open(path);
    expect(await notAvailable()).toBeTruthy();
    expect(h.state.mounted).toEqual([]);
  });

  it.each([
    ['/grades/class-entry', 'ClassGradeEntry', ['BP-GRADE-DRAFT-001']],
    ['/teacher/attendance/configured', 'ConfiguredSessionMark', ['BP-ATTENDANCE-POLICY-001', ...fx('AttendanceMarkableClassesController_findMarkableClasses')]],
  ])('%s opens for a teacher with grants and no role row', async (path, name, requirements) => {
    h.state.profile = { id: 'u1', tenant_id: 't1' };
    h.state.admitted = [...requirements, NAV_OPERATION_BINDINGS[path]];
    open(path);
    expect(await screen.findByText(`screen ${name}`)).toBeTruthy();
  });

  it('keeps non-release builds unrestricted and reads no projection for them', async () => {
    vi.stubEnv('MODE', 'test');
    as('teacher');
    open('/teacher/my-classes');
    expect(await screen.findByText('screen MyClasses')).toBeTruthy();
    expect(h.state.requests).toEqual([]);
  });
});

describe('AC3: nothing mounts while admission is unknown', () => {
  const PATHS: [string, string][] = [['/grades/class-entry', 'teacher'], ['/students', 'admin']];
  const quiet = () => {
    expect(h.state.mounted).toEqual([]);
    expect(h.state.requests.filter((url) => url !== '/me/capabilities')).toEqual([]);
  };
  const expectRetry = () => {
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
    expect(screen.queryByText(/release/i)).toBeNull();
  };

  // Long enough for a lazily loaded screen to mount if nothing held it back.
  const settle = () => act(async () => { await new Promise((resolve) => { setTimeout(resolve, 200); }); });

  it.each(PATHS)('%s: while the roles are loading', async (path, role) => {
    as(role);
    // Full admission, so only the loading state can hold the screen back.
    h.state.admitted = ROUTES.find(([address]) => address === path)?.[3] ?? [];
    h.state.loading = true;
    open(path);
    await settle();
    quiet();
  });

  it.each(PATHS)('%s: while the projection is loading', async (path, role) => {
    as(role);
    h.state.answer = 'pending';
    open(path);
    await settle();
    expect(screen.queryByRole('heading', { name: 'Not available' })).toBeNull();
    quiet();
  });

  it.each(PATHS)('%s: a failed projection read offers a retry that reads again', async (path, role) => {
    as(role);
    h.state.answer = 'fail';
    open(path);
    await screen.findByRole('alert');
    expectRetry();
    quiet();
    const before = h.state.requests.length;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByRole('alert');
    expect(h.state.requests.length).toBe(before + 1);
  });

  it.each(PATHS)('%s: an unavailable release authority is not worded as not in the release', async (path, role) => {
    as(role);
    h.state.answer = 'no-authority';
    open(path);
    await screen.findByRole('alert');
    expectRetry();
    quiet();
  });

  it('unmounts a screen whose projection goes stale', async () => {
    vi.useFakeTimers();
    as('teacher');
    h.state.admitted = ['BP-GRADE-DRAFT-001'];
    open('/grades/class-entry');
    await act(() => vi.advanceTimersByTimeAsync(10));
    expect(screen.getByText('screen ClassGradeEntry')).toBeTruthy();
    h.state.answer = 'pending';
    await act(() => vi.advanceTimersByTimeAsync(5 * 60_000 + 10));
    expect(screen.queryByText('screen ClassGradeEntry')).toBeNull();
    expectRetry();
  });

  it('after the 8 second sign-in timeout: no screen, and Retry asks for the sign-in again', async () => {
    vi.useFakeTimers();
    h.state.loading = true;
    function TimedOut() {
      const [loading, setLoading] = useState(true);
      const { createSafetyTimeout } = useSessionManager({
        enabled: false, setIsLoading: setLoading, setUser: () => undefined, setSession: () => undefined,
        setProfile: () => undefined, setRoles: () => undefined, invalidateUserData: () => undefined,
        resetAuthorityVersion: () => undefined, transitionAuthority: () => undefined,
        fetchUserData: async () => undefined,
      });
      if (loading) createSafetyTimeout(true);
      h.state.loading = loading;
      return (
        <TeacherEntryGate href="/grades/class-entry"><p>screen ClassGradeEntry</p></TeacherEntryGate>
      );
    }
    render(wrap(<TimedOut />));
    expect(screen.queryByText('screen ClassGradeEntry')).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(8_000));
    expectRetry();
    expect(screen.queryByText('screen ClassGradeEntry')).toBeNull();
    expect(h.state.requests).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(h.refresh).toHaveBeenCalledTimes(1);
  });
});

/** The app's own guard chain: ProtectedRoute around the route table, with the address on view. */
function Address() {
  return <output data-testid="address">{useLocation().pathname}</output>;
}
function Guarded() {
  return <><Table /><Address /></>;
}
const openInApp = (path: string) => render(wrap(
  <Routes>
    <Route element={<ProtectedRoute />}><Route path="*" element={<Guarded />} /></Route>
  </Routes>, path,
));
const address = () => screen.getByTestId('address').textContent;

const OTHER_ROLES = GATED.flatMap(([path, name, owner, requirements]) =>
  ['admin', 'teacher', 'student', 'parent']
    .filter((role) => role !== owner)
    .map((role) => [path, role, name, requirements] as const));

describe('AC2: the role label neither opens nor closes a gated route, through ProtectedRoute', () => {
  it.each(OTHER_ROLES)('%s mounts for the %s role that holds the admission', async (path, role, name, requirements) => {
    as(role);
    h.state.admitted = requirements;
    openInApp(path);
    expect(await screen.findByText(`screen ${name}`)).toBeTruthy();
    expect(address()).toBe(path);
  });

  it.each(OTHER_ROLES)('%s shows not-available to the %s role without the admission', async (path, role) => {
    as(role);
    openInApp(path);
    expect(await notAvailable()).toBeTruthy();
    expect(address()).toBe(path);
    expect(h.state.mounted).toEqual([]);
    expect(h.state.requests.filter((url) => !url.includes('capabilities'))).toEqual([]);
  });

  it.each([
    ['/students', 'Students', fx('StudentsController_findAll', 'StudentsController_getStats')],
    ['/grades/manager', 'GradesManager', fx('AssessmentsReadController_findAll')],
    ['/attendance/configured/mark', 'ConfiguredSessionMark', ['BP-ATTENDANCE-POLICY-001', ...fx('AttendanceMarkableClassesController_findMarkableClasses')]],
  ])('%s opens on its openers for a grant-only principal', async (path, name, requirements) => {
    h.state.profile = { id: 'u1', tenant_id: 't1' };
    h.state.admitted = requirements;
    openInApp(path);
    expect(await screen.findByText(`screen ${name}`)).toBeTruthy();
    expect(address()).toBe(path);
  });

  it('keeps a screen the release list leaves out closed, whatever is admitted', async () => {
    as('admin');
    h.state.admitted = fx('StaffByUserController_findByUserId', 'TeacherClassesController_getTeacherClasses');
    openInApp('/teacher/my-classes');
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
    expect(address()).not.toBe('/teacher/my-classes');
    expect(h.state.mounted).not.toContain('MyClasses');
  });

  it('keeps the role check in a non-release build', async () => {
    vi.stubEnv('MODE', 'test');
    as('parent');
    openInApp('/students');
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
    expect(address()).not.toBe('/students');
    expect(h.state.mounted).not.toContain('Students');
  });
});

/** The markable-classes read has no requirement yet; everything else is what the role really holds. */
const MARKABLE = fx('AttendanceMarkableClassesController_findMarkableClasses');
const TEACHER_HOLDS = roleCapabilities(resolvePath(process.cwd(), '../..'), 'teacher');
const holding = (...without: string[]) => [
  ...TEACHER_HOLDS.filter((capability) => !without.includes(capability)), ...MARKABLE,
];

describe('AC2: the capabilities the teacher role really holds open the configured marking screen', () => {
  const PATHS = ['/teacher/attendance/configured', '/attendance/configured/mark'];

  it('is a role that holds the policy read\'s other capability and not the catalogue requirement', () => {
    expect(TEACHER_HOLDS).toContain('BP-ATTENDANCE-PROJECTION-001');
    expect(TEACHER_HOLDS).not.toContain('BP-ATTENDANCE-POLICY-001');
  });

  it.each(PATHS)('%s mounts for a teacher', async (path) => {
    as('teacher');
    h.state.admitted = holding();
    openInApp(path);
    expect(await screen.findByText('screen ConfiguredSessionMark')).toBeTruthy();
    expect(address()).toBe(path);
  });

  it.each(PATHS)('%s stays closed without either capability the policy read accepts', async (path) => {
    as('teacher');
    h.state.admitted = holding('BP-ATTENDANCE-PROJECTION-001');
    openInApp(path);
    expect(await notAvailable()).toBeTruthy();
    expect(h.state.mounted).toEqual([]);
  });
});

describe('CLAUDE.md rule 8: a refusal by the gate is recorded', () => {
  const recorded = (path: string) => (path === '/teacher/grade-entry/a1' ? '/teacher/grade-entry/:assessmentId' : path);

  it.each(GATED)('%s records one refusal, with the route address and no record id', async (path, _name, role) => {
    as(role);
    openInApp(path);
    await notAvailable();
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    expect(h.logged.mock.calls).toEqual([['u1', recorded(path), 'route_access']]);
  });

  it('records nothing for a visit the projection admits', async () => {
    as('teacher');
    h.state.admitted = ['BP-GRADE-DRAFT-001'];
    openInApp('/grades/class-entry');
    await screen.findByText('screen ClassGradeEntry');
    expect(h.logged).not.toHaveBeenCalled();
  });

  it.each(['pending', 'fail', 'no-authority'] as const)('records nothing while admission is unknown (%s)', async (answer) => {
    as('teacher');
    h.state.answer = answer;
    openInApp('/grades/class-entry');
    await act(() => new Promise((resolve) => setTimeout(resolve, 200)));
    expect(h.logged).not.toHaveBeenCalled();
  });
});
