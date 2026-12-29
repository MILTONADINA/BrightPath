/**
 * P1-56 / Feature 41 FR-010: every entry a navigation surface offers a teacher is
 * declared, every declared entry is one a surface lists, and each mounts the screen
 * it declares. The surfaces and the route tables are rendered; nothing is read from
 * their source.
 */
import { cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Outlet, useLocation, useRoutes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TEACHER_NAV_DECLARATIONS } from '@/components/navigation/capability-projection/navOperationBindings';

const h = vi.hoisted(() => ({ page: (name: string) => ({ default: () => <p>screen {name}</p> }) }));
const auth = vi.hoisted(() => ({
  roles: [{ role: 'teacher' }], isLoading: false, profile: { id: 'u1', tenant_id: 't1', onboarding_complete: true },
  user: { id: 'u1' }, hasRole: (role: string) => role === 'teacher',
  hasAnyRole: (roles: string[]) => roles.includes('teacher'), signOut: () => Promise.resolve(),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ subscription: null }) }));
vi.mock('@/hooks/useMobile', () => ({ useIsMobile: () => false }));
// A live teacher grant: the two teacher operations a portal screen is bound to.
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => {
  const admitted = new Set(['BP-ATTENDANCE-SESSION-001', 'BP-GRADE-DRAFT-001']);
  const projection = { status: 'ready', admitted, fetchedAtMs: Date.now() };
  return {
    useCapabilityProjection: () => projection,
    useIsOperationAdmitted: (operation: string) => admitted.has(operation),
  };
});
// `open` answers every route check with yes, so a surface lists all it has.
const access = vi.hoisted(() => ({ open: false }));
vi.mock('@/hooks/useCapabilities', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/useCapabilities')>();
  return {
    ...actual,
    useCapabilities: () => {
      const real = actual.useCapabilities();
      return access.open ? { ...real, canAccessRoute: () => true } : real;
    },
  };
});
vi.mock('@/components/RBACRoute', () => ({ RBACRoute: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock('@/components/layout/RoleBasedLayout', () => ({ RoleBasedLayout: () => <Outlet /> }));

vi.mock('@/pages/teacher/TeacherHome', () => h.page('pages/teacher/TeacherHome.tsx'));
vi.mock('@/pages/teacher/MyClasses', () => h.page('pages/teacher/MyClasses.tsx'));
vi.mock('@/pages/teacher/TeacherAttendance', () => h.page('pages/teacher/TeacherAttendance.tsx'));
vi.mock('@/pages/teacher/TeacherAssessments', () => h.page('pages/teacher/TeacherAssessments.tsx'));
vi.mock('@/pages/teacher/GradeEntry', () => h.page('pages/teacher/GradeEntry.tsx'));
vi.mock('@/pages/teacher/GradeEntryDetail', () => h.page('pages/teacher/GradeEntryDetail.tsx'));
vi.mock('@/pages/teacher/Materials', () => h.page('pages/teacher/Materials.tsx'));
vi.mock('@/pages/teacher/TeacherTimetable', () => h.page('pages/teacher/TeacherTimetable.tsx'));
vi.mock('@/pages/teacher/TeacherMessages', () => h.page('pages/teacher/TeacherMessages.tsx'));
vi.mock('@/pages/teacher/TeacherAnalytics', () => h.page('pages/teacher/TeacherAnalytics.tsx'));
vi.mock('@/pages/attendance/ConfiguredSessionMark', () => h.page('pages/attendance/ConfiguredSessionMark.tsx'));
vi.mock('@/pages/grades/GradeEntry', () => h.page('pages/grades/GradeEntry.tsx'));
vi.mock('@/pages/academic/AssessmentDefinitionsPage', () => h.page('pages/academic/AssessmentDefinitionsPage.tsx'));
vi.mock('@/pages/attendance/AttendanceTracker', () => h.page('pages/attendance/AttendanceTracker.tsx'));
vi.mock('@/pages/grades/GradesManager', () => h.page('pages/grades/GradesManager.tsx'));
vi.mock('@/pages/Calendar', () => h.page('pages/Calendar.tsx'));
vi.mock('@/pages/Communication', () => h.page('pages/Communication.tsx'));
vi.mock('@/pages/Dashboard', () => h.page('pages/Dashboard.tsx'));
vi.mock('@/pages/Students', () => h.page('pages/Students.tsx'));
vi.mock('@/pages/Settings', () => h.page('pages/Settings.tsx'));

import { AppSidebar } from '@/components/AppSidebar';
import { IconSidebar } from '@/components/IconSidebar';
import { BottomNav } from '@/components/mobile/BottomNav';
import { BottomNavigation } from '@/components/mobile/BottomNavigation';
import { SidebarProvider } from '@/components/ui/sidebar';
import { useCapabilities } from '@/hooks/useCapabilities';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';
import { sharedRoutes } from '@/routes/shared.routes';
import { teacherRoutes } from '@/routes/teacher.routes';

afterEach(() => { cleanup(); access.open = false; });

function inApp({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}><MemoryRouter>{children}</MemoryRouter></QueryClientProvider>;
}

const linked = (surface: React.ReactElement) => {
  render(surface, { wrapper: inApp });
  return screen.queryAllByRole('link', { hidden: true })
    .map((element) => element.getAttribute('href'))
    .filter((href): href is string => href !== null && href !== '#');
};

function Where() {
  return <output>{useLocation().pathname}</output>;
}
/** The address each button of a bottom bar opens, in the order shown. */
const pressed = (bar: React.ReactElement) => {
  window.innerWidth = 375;
  render(<>{bar}<Where /></>, { wrapper: inApp });
  return screen.queryAllByRole('button', { hidden: true }).map((button) => {
    fireEvent.click(button);
    return screen.getByRole('status', { hidden: true }).textContent ?? '';
  });
};

/** What each navigation surface offers a teacher. */
const offered = {
  // The entries useRoleNavigation builds, through the route check of useCapabilities.
  roleMenu: () => {
    const { result } = renderHook(() => useCapabilities(), { wrapper: inApp });
    return buildNavigationItems(result.current.canAccessRoute, 'test', true).map((item) => item.href);
  },
  sidebar: () => linked(<SidebarProvider><AppSidebar /></SidebarProvider>),
  iconSidebar: () => linked(<IconSidebar isExpanded setIsExpanded={() => undefined} />),
  bottomNav: () => pressed(<BottomNav />),
  bottomNavigation: () => pressed(<BottomNavigation />),
};

const listed = (list: () => string[]) => {
  const hrefs = list();
  cleanup();
  return hrefs;
};

describe('P1-56 teacher navigation surfaces', () => {
  it.each(Object.entries(offered))('%s offers a teacher only declared entries', (_surface, list) => {
    const hrefs = listed(list);
    expect(hrefs.length).toBeGreaterThan(0);
    expect(hrefs.filter((href) => !(href in TEACHER_NAV_DECLARATIONS))).toEqual([]);
  });

  it('declares nothing that no surface lists', () => {
    access.open = true;
    const all = new Set(Object.values(offered).flatMap(listed));
    expect(Object.keys(TEACHER_NAV_DECLARATIONS).filter((href) => !all.has(href))).toEqual([]);
  });

  it.each(['bottomNav', 'bottomNavigation'] as const)('%s lists these four entries for a teacher', (surface) => {
    access.open = true;
    expect(listed(offered[surface])).toEqual(['/dashboard', '/students', '/grades/manager', '/settings']);
  });

  it.each(Object.entries(TEACHER_NAV_DECLARATIONS))('%s mounts the screen it declares', async (href, declaration) => {
    function Table() {
      return useRoutes([...teacherRoutes, ...sharedRoutes]);
    }
    render(<MemoryRouter initialEntries={[href]}><Table /></MemoryRouter>);
    expect(await screen.findByText(`screen ${declaration.screen}`)).toBeInTheDocument();
  });
});
