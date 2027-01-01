/** Feature 17 CAP-READ: the employment screen's menu entry follows the stored grant. */
import { describe, expect, it } from 'vitest';
import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';
import type { NavItem } from '@/hooks/useRoleNavigation/types';
import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { routeAdmittedByGrant } from '@/components/navigation/capability-projection/grantRouting';
import { emittable } from '@/tests/support/capability-stand-in';

const NOW = 10_000;
const PATH = '/hr/employment-records';

const menu = (ids: readonly string[]) => {
  const projection: CapabilityProjection = {
    status: 'ready',
    admitted: emittable(ids),
    fetchedAtMs: NOW,
  };
  const items: NavItem[] = [];
  addBoundScreenNavItems(
    (item) => items.push(item),
    (path) => routeAdmittedByGrant(path, projection, undefined, NOW),
  );
  return filterNavigation(items, projection, { nowMs: NOW }).items.map((item) => item.href);
};

describe('employment records way in', () => {
  it('shows the entry to a stored holder of hr.employment.read', () => {
    expect(menu(['hr.employment.read'])).toContain(PATH);
  });

  it('hides it from a person without the grant', () => {
    expect(menu(['hr.linkage.read'])).not.toContain(PATH);
  });
});
