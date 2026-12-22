/**
 * P1-56: in a release build a teacher entry is offered only when every declared
 * operation is catalogued and enabled; a hidden entry opened by URL mounts
 * nothing, so it makes no call. Presentation only: the server authorizes.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TEACHER_NAV_DECLARATIONS } from '@/components/navigation/capability-projection/navOperationBindings';
import { declaredEntryInRelease, navigationAudience } from '@/components/navigation/capability-projection/teacherEntries';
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
const hidden = entries.filter((href) => !declaredEntryInRelease(href, { mode: 'production', audience: 'teacher' }));
const synthetic = (operations: Record<string, string | null>) => ({ '/teacher/x': { screen: 'x.tsx', operations } });
const released = (operations: Record<string, string | null>) => declaredEntryInRelease('/teacher/x', {
  mode: 'production', audience: 'teacher', declarations: synthetic(operations), enabled: new Set(['BP-A']),
});

describe('P1-56 release gate for a declared entry', () => {
  it('offers an entry only when each declared operation is catalogued and enabled', () => {
    expect(released({ one: 'BP-A', two: 'BP-A' })).toBe(true);
    expect(released({})).toBe(true);
    expect(released({ one: 'BP-A', two: null })).toBe(false);
    expect(released({ one: 'BP-A', two: 'BP-NOT-ENABLED' })).toBe(false);
  });

  it('refuses a teacher entry that has no declaration, and leaves other menus alone', () => {
    const shown = (href: string, audience: 'teacher' | 'grant-only' | 'other', mode = 'production') =>
      declaredEntryInRelease(href, { mode, audience });
    expect(shown('/teacher/undeclared', 'teacher')).toBe(false);
    expect(shown('/teacher/undeclared', 'grant-only')).toBe(false);
    expect(shown('/teacher/undeclared', 'teacher', 'test')).toBe(true);
    expect(shown('/staff', 'teacher')).toBe(true);
    expect(shown('/students', 'teacher')).toBe(false);
    // A grant-only principal is how a first-school teacher signs in.
    expect(shown('/grades/class-entry', 'grant-only')).toBe(false);
    expect(shown('/students', 'grant-only')).toBe(true);
    expect(shown('/students', 'other')).toBe(true);
    expect(shown('/teacher/home', 'other')).toBe(true);
  });

  it('names the menu from the role rows, without granting anything', () => {
    expect(navigationAudience([{ role: 'admin' }, { role: 'teacher' }])).toBe('teacher');
    expect(navigationAudience([])).toBe('grant-only');
    expect(navigationAudience(undefined)).toBe('grant-only');
    expect(navigationAudience([{ role: 'admin' }])).toBe('other');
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
    const teacher = (mode: string) => buildNavigationItems(() => true, mode, 'teacher')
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
