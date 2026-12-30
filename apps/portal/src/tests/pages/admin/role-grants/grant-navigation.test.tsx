import { describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach } from 'vitest';
import { addAdminNavItems } from '@/hooks/useRoleNavigation/nav-admin';
import { capabilityOwnersForRoute } from '@/hooks/useCapabilities/capability-route-policy';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { grantAdmission, soleGrantSchool } from '@/pages/admin/role-grants/grant-access';
import type { NavItem } from '@/hooks/useRoleNavigation/types';

vi.mock('@/utils/lazyWithRetry', () => ({ lazyWithRetry: () => () => <div>Grant route component</div> }));
vi.mock('@/routes/route-helpers', () => ({ rbacRoute: (path: string) => ({ path, element: <div>{path}</div> }) }));
import { adminRoutes } from '@/routes/admin.routes';
import { emittable } from '@/tests/support/capability-stand-in';
afterEach(cleanup);
const projection = () => ({ status: 'ready' as const, admitted: emittable(['BP-GRANT-ISSUE-001', 'BP-GRANT-REVOKE-001']), fetchedAtMs: Date.now() });
describe('school access navigation', () => {
  it('registers the protected admin route', () => {
    const route = adminRoutes.find(({ path }) => path === '/admin/role-grants');
    expect(route).toBeDefined(); render(<>{route?.element}</>);
    expect(screen.getByText('/admin/role-grants')).toBeTruthy();
  });
  it('shows the operation-bound sidebar link for school administrators only', () => {
    const owners = capabilityOwnersForRoute('/admin/role-grants');
    expect(owners.sort()).toEqual(['admin', 'school_admin', 'school_administrator']);
    for (const role of ['admin', 'school_admin', 'school_administrator', 'teacher', 'principal', 'finance', 'org_admin', 'platform_admin', 'school_owner']) {
      const items: NavItem[] = [];
      addAdminNavItems((item) => items.push(item), (path) => path === '/admin/role-grants' && owners.includes(role));
      const visible = filterNavigation(items, projection()).items;
      render(<nav>{visible.map((item) => <a key={item.href} href={item.href}>{item.label}</a>)}</nav>);
      expect(!!screen.queryByRole('link', { name: 'School access' })).toBe(['admin', 'school_admin', 'school_administrator'].includes(role));
      cleanup();
    }
  });
  it('removes navigation when the operation is revoked and denies the direct page admission', () => {
    const items: NavItem[] = [];
    addAdminNavItems((item) => items.push(item), (path) => path === '/admin/role-grants');
    expect(filterNavigation(items, { ...projection(), admitted: new Set() }).items).toEqual([]);
    expect(grantAdmission({ ...projection(), admitted: new Set() })).toEqual({ issue: false, revoke: false });
    expect(grantAdmission({ ...projection(), fetchedAtMs: 0 })).toEqual({ issue: false, revoke: false });
  });
  it('OWNER-GRANT-001 admits an invited grant-only administrator from the live projection alone (no role label)', () => {
    expect(grantAdmission(projection())).toEqual({ issue: true, revoke: true });
    expect(grantAdmission({ ...projection(), admitted: emittable(['BP-GRANT-REVOKE-001']) })).toEqual({ issue: false, revoke: true });
    expect(grantAdmission({ status: 'loading' })).toEqual({ issue: false, revoke: false });
  });
  it('OWNER-GRANT-001 acts in the single school of the caller own active grants; zero or several fail closed', () => {
    expect(soleGrantSchool([{ school_id: 's1', state: 'ACTIVE' }, { school_id: 's1', state: 'ACTIVE' }])).toBe('s1');
    expect(soleGrantSchool([{ school_id: 's1', state: 'ACTIVE' }, { school_id: 's2', state: 'REVOKED' }])).toBe('s1');
    expect(soleGrantSchool([{ school_id: 's1', state: 'ACTIVE' }, { school_id: 's2', state: 'ACTIVE' }])).toBeNull();
    expect(soleGrantSchool([{ school_id: 's1', state: 'REVOKED' }])).toBeNull();
    expect(soleGrantSchool([])).toBeNull();
  });
});
