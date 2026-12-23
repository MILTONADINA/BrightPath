/**
 * P1-56: in a release build a teacher entry is offered only when every declared
 * operation is catalogued and enabled; a hidden entry opened by URL mounts
 * nothing, so it makes no call. Presentation only: the server authorizes.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TEACHER_NAV_DECLARATIONS } from '@/components/navigation/capability-projection/navOperationBindings';
import { declaredEntryInRelease, teacherOnlyMenu } from '@/components/navigation/capability-projection/teacherEntries';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { grantHomeRoute, routeAdmittedByGrant } from '@/components/navigation/capability-projection/grantRouting';
import { TeacherEntryGate } from '@/components/navigation/capability-projection/TeacherEntryGate';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';
import { AppSidebar } from '@/components/AppSidebar';
import { IconSidebar } from '@/components/IconSidebar';
import { BottomNav } from '@/components/mobile/BottomNav';
import { BottomNavigation } from '@/components/mobile/BottomNavigation';

const h = vi.hoisted(() => ({ mode: 'production', role: 'teacher' }));

vi.mock('@/routes/release-profile-routes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/routes/release-profile-routes')>()),
  currentBuildMode: () => h.mode,
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    signOut: vi.fn(), roles: [{ role: h.role }], hasAnyRole: (names: string[]) => names.includes(h.role),
  }),
}));
// Every route admitted: only the declaration gate can remove an entry here.
vi.mock('@/hooks/useCapabilities', () => ({ useCapabilities: () => ({ canAccessRoute: () => true }) }));
vi.mock('@/components/ui/sidebar', () => {
  const Plain = ({ children }: { children?: React.ReactNode }) => <div>{children}</div>;
  return {
    Sidebar: Plain, SidebarContent: Plain, SidebarGroup: Plain, SidebarGroupContent: Plain,
    SidebarMenu: Plain, SidebarMenuButton: Plain, SidebarMenuItem: Plain, useSidebar: () => ({ state: 'expanded' }),
  };
});

afterEach(() => { cleanup(); h.mode = 'production'; h.role = 'teacher'; });

const entries = Object.keys(TEACHER_NAV_DECLARATIONS);
const hidden = entries.filter((href) => !declaredEntryInRelease(href, { mode: 'production', teacherOnly: true }));
const synthetic = (operations: Record<string, string | null>) => ({ '/teacher/x': { screen: 'x.tsx', operations } });
const released = (operations: Record<string, string | null>) => declaredEntryInRelease('/teacher/x', {
  mode: 'production', declarations: synthetic(operations), enabled: new Set(['BP-A']),
});

describe('P1-56 release gate for a declared entry', () => {
  it('offers an entry only when each declared operation is catalogued and enabled', () => {
    expect(released({ one: 'BP-A', two: 'BP-A' })).toBe(true);
    expect(released({})).toBe(true);
    expect(released({ one: 'BP-A', two: null })).toBe(false);
    expect(released({ one: 'BP-A', two: 'BP-NOT-ENABLED' })).toBe(false);
  });

  it('gates a teaching entry for everyone, and a shared one for a teacher-only menu', () => {
    const shown = (href: string, teacherOnly: boolean, mode = 'production') =>
      declaredEntryInRelease(href, { mode, teacherOnly });
    expect(shown('/teacher/undeclared', false)).toBe(false);
    expect(shown('/teacher/undeclared', false, 'test')).toBe(true);
    expect(shown('/teacher/home', false)).toBe(false);
    expect(shown('/grades/class-entry', false)).toBe(false);
    expect(shown('/staff', true)).toBe(true);
    expect(shown('/students', true)).toBe(false);
    // An administrator who also teaches keeps the administrator entries.
    expect(shown('/students', false)).toBe(true);
    expect(teacherOnlyMenu([{ role: 'teacher' }])).toBe(true);
    expect(teacherOnlyMenu([{ role: 'admin' }, { role: 'teacher' }])).toBe(false);
    expect(teacherOnlyMenu([])).toBe(false);
    expect(teacherOnlyMenu(undefined)).toBe(false);
  });

  it('withholds a bound teaching route and its landing from a grant-only principal', () => {
    const projection = {
      status: 'ready' as const, fetchedAtMs: Date.now(),
      admitted: new Set(['BP-ATTENDANCE-SESSION-001', 'BP-GRADE-DRAFT-001']),
    };
    for (const path of ['/teacher/attendance/configured', '/grades/class-entry']) {
      expect(routeAdmittedByGrant(path, projection), path).toBe(false);
      h.mode = 'test';
      expect(routeAdmittedByGrant(path, projection), path).toBe(true);
      h.mode = 'production';
    }
    expect(grantHomeRoute(projection)).toBeNull();
  });

  it('drops a teaching entry from the mounted sidebar projection whatever the role rows', () => {
    const projection = { status: 'ready' as const, fetchedAtMs: Date.now(), admitted: new Set(['BP-GRADE-DRAFT-001']) };
    const items = [{ href: '/grades/class-entry' }];
    expect(filterNavigation(items, projection, { mode: 'production' }).items).toEqual([]);
    expect(filterNavigation(items, projection, { mode: 'test' }).items).toEqual(items);
  });

  it('currently holds every teacher entry back, each on an uncatalogued operation', () => {
    expect(hidden).toEqual(entries);
    for (const href of hidden) {
      expect(Object.values(TEACHER_NAV_DECLARATIONS[href].operations), href).toContain(null);
    }
  });

  it.each(entries)('%s opened by URL shows not-available and mounts nothing that could call', (href) => {
    const mounted = vi.fn();
    const Screen = () => { mounted(); return <p>screen</p>; };
    render(<TeacherEntryGate href={href}><Screen /></TeacherEntryGate>);
    expect(screen.getByRole('heading', { level: 1, name: 'Not available' })).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('not available');
    expect(mounted).not.toHaveBeenCalled();
  });

  it('mounts the screen when the entry is offered', () => {
    h.mode = 'test';
    render(<TeacherEntryGate href="/teacher/home"><p>screen</p></TeacherEntryGate>);
    expect(screen.getByText('screen')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Not available' })).toBeNull();
  });
});

const hrefsOf = () => screen.queryAllByRole('link').map((link) => link.getAttribute('href'));
const labelsOf = () => screen.queryAllByRole('button').map((button) => button.getAttribute('aria-label'));

describe('P1-56 every navigation surface applies the gate', () => {
  it('useRoleNavigation drops each teacher entry in a release build and keeps them otherwise', () => {
    const teacher = (mode: string) => buildNavigationItems(() => true, mode, true)
      .map((item) => item.href).filter((href) => entries.includes(href));
    expect(teacher('production')).toEqual([]);
    expect(teacher('test')).toContain('/teacher/my-classes');
  });

  it.each([
    ['sidebar', <AppSidebar key="s" />],
    ['icon sidebar', <IconSidebar key="i" isExpanded setIsExpanded={() => {}} />],
  ])('the %s drops them for a teacher and keeps the rest', (_name, element) => {
    render(<MemoryRouter>{element}</MemoryRouter>);
    expect(hrefsOf().filter((href) => entries.includes(href!))).toEqual([]);
    expect(hrefsOf()).toContain('/parent/home');
    cleanup();
    h.mode = 'test';
    render(<MemoryRouter>{element}</MemoryRouter>);
    expect(hrefsOf()).toContain('/teacher/my-classes');
  });

  it.each([['BottomNav', BottomNav], ['BottomNavigation', BottomNavigation]])('%s drops them for a teacher', (_name, Bar) => {
    Object.defineProperty(window, 'innerWidth', { value: 375, configurable: true });
    render(<MemoryRouter><Bar /></MemoryRouter>);
    expect(labelsOf()).toEqual([]);
    cleanup();
    h.mode = 'test';
    render(<MemoryRouter><Bar /></MemoryRouter>);
    expect(labelsOf()).toEqual(['Home', 'Students', 'Grades', 'Settings']);
  });
});
