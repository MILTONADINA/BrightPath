/**
 * P1-56: in a release build a teacher entry is offered only when every opening
 * operation is catalogued and enabled; a screen whose openers are not admitted
 * mounts nothing, so it makes no call. Presentation only: the server authorizes.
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

const h = vi.hoisted(() => ({ mode: 'production', role: 'teacher', admitted: [] as string[] }));

vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', admitted: new Set(h.admitted), fetchedAtMs: Date.now() }),
}));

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

afterEach(() => { cleanup(); h.mode = 'production'; h.role = 'teacher'; h.admitted = []; });

const entries = Object.keys(TEACHER_NAV_DECLARATIONS);
const hidden = entries.filter((href) => !declaredEntryInRelease(href, { mode: 'production', teacherOnly: true }));
const offered = entries.filter((href) => !hidden.includes(href));
/** Every requirement the catalogue gives any declared call: the widest real admission. */
const catalogued = Object.values(TEACHER_NAV_DECLARATIONS)
  .flatMap((d) => Object.values(d.operations)).filter((r): r is string => r !== null);
const synthetic = (operations: Record<string, string | null>, opens: string[]) =>
  ({ '/teacher/x': { screen: 'x.tsx', opens, operations } });
const released = (operations: Record<string, string | null>, opens = Object.keys(operations)) =>
  declaredEntryInRelease('/teacher/x', {
    mode: 'production', declarations: synthetic(operations, opens), enabled: new Set(['BP-A']),
  });

describe('P1-56 release gate for a declared entry', () => {
  it('offers an entry only when each opening operation is catalogued and enabled', () => {
    expect(released({ one: 'BP-A', two: 'BP-A' })).toBe(true);
    expect(released({})).toBe(true);
    expect(released({ one: 'BP-A', two: null })).toBe(false);
    expect(released({ one: 'BP-A', two: 'BP-NOT-ENABLED' })).toBe(false);
    // A call the screen can open without does not withhold it.
    expect(released({ one: 'BP-A', two: null }, ['one'])).toBe(true);
  });

  it('gates a teaching entry for everyone, and a shared one for a teacher-only menu', () => {
    const shown = (href: string, teacherOnly: boolean, mode = 'production') =>
      declaredEntryInRelease(href, { mode, teacherOnly });
    expect(shown('/teacher/undeclared', false)).toBe(false);
    expect(shown('/teacher/undeclared', false, 'test')).toBe(true);
    expect(shown('/teacher/home', false)).toBe(false);
    expect(shown('/grades/class-entry', false)).toBe(true);
    expect(shown('/staff', true)).toBe(true);
    expect(shown('/students', true)).toBe(false);
    // An administrator who also teaches keeps the administrator entries.
    expect(shown('/students', false)).toBe(true);
    expect(teacherOnlyMenu([{ role: 'teacher' }])).toBe(true);
    expect(teacherOnlyMenu([{ role: 'admin' }, { role: 'teacher' }])).toBe(false);
    expect(teacherOnlyMenu([])).toBe(false);
    expect(teacherOnlyMenu(undefined)).toBe(false);
  });

  it('opens a bound teaching route to a grant-only principal only on its openers', () => {
    const projection = {
      status: 'ready' as const, fetchedAtMs: Date.now(),
      admitted: new Set(['BP-ATTENDANCE-SESSION-001', 'BP-GRADE-DRAFT-001']),
    };
    // This holder lacks the commit capability its class list read needs, so the address stays closed.
    expect(routeAdmittedByGrant('/teacher/attendance/configured', projection)).toBe(false);
    h.mode = 'test';
    expect(routeAdmittedByGrant('/teacher/attendance/configured', projection)).toBe(true);
    h.mode = 'production';
    expect(routeAdmittedByGrant('/grades/class-entry', projection)).toBe(true);
    expect(grantHomeRoute(projection)).toBe('/grades/class-entry');
    const sessionOnly = { ...projection, admitted: new Set(['BP-ATTENDANCE-SESSION-001']) };
    expect(routeAdmittedByGrant('/grades/class-entry', sessionOnly)).toBe(false);
    expect(grantHomeRoute(sessionOnly)).toBeNull();
  });

  it('drops a teaching entry from the mounted sidebar projection whatever the role rows', () => {
    const projection = {
      status: 'ready' as const, fetchedAtMs: Date.now(),
      admitted: new Set(['BP-ATTENDANCE-SESSION-001', 'BP-GRADE-DRAFT-001']),
    };
    const items = [{ href: '/teacher/attendance/configured' }, { href: '/grades/class-entry' }];
    expect(filterNavigation(items, projection, { mode: 'production' }).items).toEqual([items[1]]);
    expect(filterNavigation(items, projection, { mode: 'test' }).items).toEqual(items);
  });

  it('currently holds back every teacher entry but four, each on an uncatalogued opener', () => {
    expect(offered).toEqual(['/teacher/attendance/configured', '/grades/class-entry', '/grades/manager', '/dashboard']);
    for (const href of hidden) {
      const { opens, operations } = TEACHER_NAV_DECLARATIONS[href];
      expect(opens.map((name) => operations[name]), href).toContain(null);
    }
  });

  it.each(hidden)('%s opened by URL shows not-available and mounts nothing that could call', (href) => {
    h.admitted = catalogued;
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
  it('useRoleNavigation drops each withheld teacher entry in a release build and keeps them otherwise', () => {
    const teacher = (mode: string) => buildNavigationItems(() => true, mode, true)
      .map((item) => item.href).filter((href) => entries.includes(href));
    expect(teacher('production')).toEqual(['/teacher/attendance/configured', '/grades/class-entry', '/grades/manager']);
    expect(teacher('test')).toContain('/teacher/my-classes');
  });

  it.each([
    ['sidebar', <AppSidebar key="s" />],
    ['icon sidebar', <IconSidebar key="i" isExpanded setIsExpanded={() => {}} />],
  ])('the %s drops them for a teacher and keeps the rest', (_name, element) => {
    render(<MemoryRouter>{element}</MemoryRouter>);
    expect(hrefsOf().filter((href) => entries.includes(href!))).toEqual(['/dashboard', '/grades/manager']);
    expect(hrefsOf()).toContain('/parent/home');
    cleanup();
    h.mode = 'test';
    render(<MemoryRouter>{element}</MemoryRouter>);
    expect(hrefsOf()).toContain('/teacher/my-classes');
  });

  it.each([['BottomNav', BottomNav], ['BottomNavigation', BottomNavigation]])('%s drops them for a teacher', (_name, Bar) => {
    Object.defineProperty(window, 'innerWidth', { value: 375, configurable: true });
    render(<MemoryRouter><Bar /></MemoryRouter>);
    expect(labelsOf()).toEqual(['Home', 'Grades']);
    cleanup();
    h.mode = 'test';
    render(<MemoryRouter><Bar /></MemoryRouter>);
    expect(labelsOf()).toEqual(['Home', 'Students', 'Grades', 'Settings']);
  });
});
