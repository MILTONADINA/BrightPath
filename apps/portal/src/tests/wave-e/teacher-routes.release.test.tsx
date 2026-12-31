/**
 * Feature 41 FR-010 (P1-56) on the real route tables: in a release build a
 * gated screen opened by URL without the admission mounts nothing, whatever the
 * role. Presentation only; the server authorizes every call. RBAC and layout are
 * replaced so that only the entry gate can keep a screen out. The admitted side
 * of the gate is route-gate.release.test.tsx.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Outlet, useRoutes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  const state = { mode: 'production', role: 'teacher', loading: false, mounted: [] as string[] };
  const page = (name: string) => ({ default: () => { state.mounted.push(name); return <p>screen {name}</p>; } });
  return { state, page };
});

vi.mock('@/routes/release-profile-routes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/routes/release-profile-routes')>()),
  currentBuildMode: () => h.state.mode,
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    roles: h.state.loading ? [] : [{ role: h.state.role }], isLoading: h.state.loading,
    profile: { id: 'u1', tenant_id: 't1' },
  }),
}));
// A ready projection that admits nothing.
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => {
  const projection = { status: 'ready', admitted: new Set<string>(), fetchedAtMs: Date.now() };
  return { useCapabilityProjection: () => projection };
});
vi.mock('@/components/RBACRoute', () => ({ RBACRoute: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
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
vi.mock('@/pages/Calendar', () => h.page('Calendar'));
vi.mock('@/pages/Communication', () => h.page('Communication'));
vi.mock('@/pages/Dashboard', () => h.page('Dashboard'));
vi.mock('@/pages/Students', () => h.page('Students'));
vi.mock('@/pages/Settings', () => h.page('Settings'));

import { teacherRoutes } from '@/routes/teacher.routes';
import { sharedRoutes } from '@/routes/shared.routes';

function Table() {
  return useRoutes([...teacherRoutes, ...sharedRoutes]);
}
const open = (path: string) => render(<MemoryRouter initialEntries={[path]}><Table /></MemoryRouter>);

/** [address, screen] per route family of the navigation report. */
const TEACHER_TABLE: [string, string][] = [
  ['/teacher/home', 'TeacherHome'],
  ['/teacher/dashboard', 'TeacherHome'],
  ['/teacher/my-classes', 'MyClasses'],
  ['/teacher/attendance', 'TeacherAttendance'],
  ['/teacher/assessments', 'TeacherAssessments'],
  ['/teacher/grade-entry', 'GradeEntry'],
  ['/teacher/grade-entry/a1', 'GradeEntryDetail'],
  ['/teacher/materials', 'Materials'],
  ['/teacher/timetable', 'TeacherTimetable'],
  ['/teacher/messages', 'TeacherMessages'],
  ['/teacher/analytics', 'TeacherAnalytics'],
];
const SHARED_TEACHING: [string, string][] = [
  ['/teacher/attendance/configured', 'ConfiguredSessionMark'],
  ['/grades/class-entry', 'ClassGradeEntry'],
];
const SHARED_ENTRIES: [string, string][] = [
  ['/academic/assessment-definitions', 'AssessmentDefinitionsPage'],
  ['/attendance/tracker', 'AttendanceTracker'],
  ['/calendar', 'Calendar'],
  ['/communication', 'Communication'],
  ['/students', 'Students'],
  ['/settings', 'Settings'],
];

afterEach(() => {
  cleanup();
  h.state.mode = 'production';
  h.state.role = 'teacher';
  h.state.loading = false;
  h.state.mounted.length = 0;
});

async function expectWithheld(path: string) {
  open(path);
  expect(await screen.findByRole('heading', { level: 1, name: 'Not available' })).toBeTruthy();
  expect(h.state.mounted).toEqual([]);
}
async function expectMounted(path: string, name: string) {
  open(path);
  expect(await screen.findByText(`screen ${name}`)).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'Not available' })).toBeNull();
}

describe.each([
  ['teacher route table', TEACHER_TABLE],
  ['teaching screens in the shared table', SHARED_TEACHING],
  ['shared teacher entries', SHARED_ENTRIES],
])('%s', (_family, rows) => {
  it.each(rows)('%s: a release build mounts nothing for a teacher', async (path) => {
    await expectWithheld(path);
  });

  it.each(rows)('%s: a non-release build mounts its screen', async (path, name) => {
    h.state.mode = 'test';
    await expectMounted(path, name);
  });
});

/** Shared entries no read opens: each tab inside admits itself, so the screen keeps its way in. */
const OPEN_WITHOUT_A_READ: [string, string][] = [['/grades/manager', 'GradesManager']];

describe('a shared entry no read opens', () => {
  it.each(OPEN_WITHOUT_A_READ)('%s mounts in a release build, for a teacher and an administrator', async (path, name) => {
    await expectMounted(path, name);
    cleanup();
    h.state.role = 'admin';
    await expectMounted(path, name);
  });

  it.each(OPEN_WITHOUT_A_READ)('%s: a non-release build mounts its screen', async (path, name) => {
    h.state.mode = 'test';
    await expectMounted(path, name);
  });
});

describe('who the gate applies to', () => {
  it.each(SHARED_TEACHING)('%s stays withheld for an administrator', async (path) => {
    h.state.role = 'admin';
    await expectWithheld(path);
  });

  it.each(SHARED_ENTRIES)('%s is judged by admission for an administrator too', async (path) => {
    h.state.role = 'admin';
    await expectWithheld(path);
  });

  // No read opens the dashboard (a landing redirect): it needs only a ready projection.
  it.each(['teacher', 'admin'])('/dashboard mounts for a %s on a ready projection', async (role) => {
    h.state.role = role;
    await expectMounted('/dashboard', 'Dashboard');
  });

  it.each([...SHARED_ENTRIES, ['/dashboard', 'Dashboard']])('%s mounts nothing while the roles are still loading', (path) => {
    h.state.loading = true;
    open(path);
    expect(screen.queryByText(/^screen /)).toBeNull();
    expect(h.state.mounted).toEqual([]);
  });
});
