/**
 * Feature 41 FR-010.c: in a release build a teaching menu entry and its address agree.
 * The real projected-menu filter, the real grant routing and the real route gate
 * over the teacher marking screen; only the projection, the build mode and the
 * signed-in user are stubbed. Presentation only: the server authorizes.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { routeAdmittedByGrant } from '@/components/navigation/capability-projection/grantRouting';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import { TeacherEntryGate } from '@/components/navigation/capability-projection/TeacherEntryGate';
import { entryAdmitted, ROUTE_DECLARATIONS } from '@/components/navigation/capability-projection/teacherEntries';

const h = vi.hoisted(() => ({ admitted: [] as string[] }));

vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', admitted: new Set(h.admitted), fetchedAtMs: Date.now() }),
}));
vi.mock('@/routes/release-profile-routes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/routes/release-profile-routes')>()),
  currentBuildMode: () => 'production',
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ isLoading: false, user: { id: 'person-1' }, profile: { id: 'person-1' }, refreshUserData: vi.fn() }),
}));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: vi.fn(async () => undefined) }));

const ADDRESS = '/teacher/attendance/configured';
const SESSION = 'BP-ATTENDANCE-SESSION-001';
const COMMIT = 'BP-ATTENDANCE-COMMIT-001';
const POLICY = 'BP-ATTENDANCE-POLICY-001';
const PROJECTION = 'BP-ATTENDANCE-PROJECTION-001';

const projection = (admitted: readonly string[]) =>
  ({ status: 'ready' as const, fetchedAtMs: Date.now(), admitted: new Set(admitted) });
const menu = (href: string, admitted: readonly string[]) =>
  filterNavigation([{ href }], projection(admitted), { mode: 'production' }).items.map((item) => item.href);
const open = (admitted: string[]) => {
  h.admitted = admitted;
  render(<TeacherEntryGate href={ADDRESS}><p>marking screen</p></TeacherEntryGate>);
};

afterEach(() => { cleanup(); h.admitted = []; });

describe('FR-010.c a teaching menu entry and its address agree', () => {
  it('a holder of only the session requirement neither sees the entry nor opens the address', () => {
    expect(menu(ADDRESS, [SESSION])).toEqual([]);
    expect(routeAdmittedByGrant(ADDRESS, projection([SESSION]))).toBe(false);
    open([SESSION]);
    expect(screen.queryByText('marking screen')).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Not available' })).toBeInTheDocument();
  });

  it.each([['the policy', POLICY], ['the projection alternative', PROJECTION]])(
    'a holder of session, commit and %s sees the entry and opens the address', (_name, third) => {
      const held = [SESSION, COMMIT, third];
      expect(menu(ADDRESS, held)).toEqual([ADDRESS]);
      expect(routeAdmittedByGrant(ADDRESS, projection(held))).toBe(true);
      open(held);
      expect(screen.getByText('marking screen')).toBeInTheDocument();
    });

  it('every bound capability without the opener requirement neither shows the marking entry nor opens it', () => {
    const held = [...new Set(Object.values(NAV_OPERATION_BINDINGS))].filter((id) => id !== COMMIT);
    expect(held).toContain(SESSION);
    expect(held).toContain(POLICY);
    expect(menu(ADDRESS, held)).toEqual([]);
    expect(routeAdmittedByGrant(ADDRESS, projection(held))).toBe(false);
    open(held);
    expect(screen.queryByText('marking screen')).toBeNull();
  });

  it('no bound teaching entry is offered to a holder its gate refuses', () => {
    const gated = Object.entries(NAV_OPERATION_BINDINGS)
      .filter(([href]) => (href.startsWith('/teacher/') || href === '/grades/class-entry') &&
        Object.prototype.hasOwnProperty.call(ROUTE_DECLARATIONS, href));
    expect(gated.map(([href]) => href)).toContain(ADDRESS);
    const deadEnds = gated.filter(([href, id]) => menu(href, [id]).length > 0 && !entryAdmitted(href, new Set([id])));
    expect(deadEnds.map(([href]) => href)).toEqual([]);
  });
});
