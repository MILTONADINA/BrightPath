/**
 * Feature 30 AS-YG2: the grade-level create screen has a way in for the holder
 * of the named grant, and none for a person the server answers nothing for it.
 */
import { describe, expect, it } from 'vitest';

import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { routeAdmittedByGrant } from '@/components/navigation/capability-projection/grantRouting';
import type { NavItem } from '@/hooks/useRoleNavigation';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';
import { emittable } from '@/tests/support/capability-stand-in';

const NOW = 10_000;
const ROUTE = '/admin/grade-levels';

const holding = (...ids: string[]): CapabilityProjection => ({
  status: 'ready',
  admitted: emittable(ids),
  fetchedAtMs: NOW,
});

const hrefs = (items: readonly NavItem[]): string[] =>
  items.flatMap((item) => [item.href, ...hrefs(item.children ?? [])]);

const menuOf = (projection: CapabilityProjection) =>
  hrefs(filterNavigation(buildNavigationItems(() => true), projection, { nowMs: NOW }).items);

describe('AS-YG2 Grade Levels menu entry', () => {
  it('shows the entry and opens the screen for a holder of BP-ACADEMIC-LEVEL-001', () => {
    const holder = holding('BP-ACADEMIC-LEVEL-001');
    expect(menuOf(holder)).toContain(ROUTE);
    expect(routeAdmittedByGrant(ROUTE, holder, undefined, NOW)).toBe(true);
  });

  it('shows no entry and opens nothing without the grant', () => {
    const other = holding('BP-ACADEMIC-SUBJECT-001');
    expect(menuOf(other)).not.toContain(ROUTE);
    expect(routeAdmittedByGrant(ROUTE, other, undefined, NOW)).toBe(false);
  });
});
