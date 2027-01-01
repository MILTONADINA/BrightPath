/**
 * P5-44: each institution and country screen has a menu entry that a holder of
 * its stored grant sees and a person without the grant does not.
 */
import { describe, expect, it } from 'vitest';

import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';
import type { NavItem } from '@/hooks/useRoleNavigation/types';
import { filterNavigation } from './filterNavigation';
import { routeAdmittedByGrant } from './grantRouting';

const NOW = Date.now();
const projection = (...ids: string[]) => ({ status: 'ready' as const, admitted: new Set(ids), fetchedAtMs: NOW });

function menu(...ids: string[]): string[] {
  const entries: NavItem[] = [];
  addBoundScreenNavItems((item) => entries.push(item), () => true);
  return filterNavigation(entries, projection(...ids), { nowMs: NOW }).items.map((item) => item.href);
}

const HOLDERS: ReadonlyArray<readonly [string, string]> = [
  ['/organization/institutions', 'institution_model.policy_version.read'],
  ['/organization/institutions', 'institution_model.policy_version.publish'],
  ['/organization/institutions', 'school.create'],
  ['/settings/country', 'settings.country_profile.select'],
  ['/settings/locale', 'settings.labels.manage'],
];

describe('P5-44 menu entries follow the stored grant', () => {
  it.each(HOLDERS)('%s is offered to a holder of %s', (route, id) => {
    expect(menu(id)).toEqual([route]);
    expect(routeAdmittedByGrant(route, projection(id), undefined, NOW)).toBe(true);
  });

  it('a person with none of the grants sees no entry and is not let in by the address', () => {
    expect(menu('BP-GRADE-DRAFT-001')).not.toContain('/organization/institutions');
    for (const [route] of HOLDERS) {
      expect(menu()).not.toContain(route);
      expect(routeAdmittedByGrant(route, projection('BP-GRADE-DRAFT-001'), undefined, NOW)).toBe(false);
    }
  });
});
