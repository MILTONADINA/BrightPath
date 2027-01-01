/**
 * INV-AUTHZ-616: the ids a live relationship holds come from the backend's
 * closed list alone, belong to no role, and open no screen for a role label.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { relationshipIdsFrom } from '../../../../../scripts/generate-portal-capability-ids.mjs';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import {
  RELATIONSHIP_BINDINGS,
  grantHomeRoute,
  isGrantOnlyRoute,
  routeAdmittedByGrant,
} from '@/components/navigation/capability-projection/grantRouting';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';
import generated from '../support/capability-ids.generated.json';
import { EMITTABLE_CAPABILITY_IDS, stagingFor } from '../support/capability-stand-in';

const repository = path.resolve(__dirname, '../../../../..');
const listed = relationshipIdsFrom(
  readFileSync(path.join(repository, 'backend/src/auth/role-grants/relationship-held-operations.catalogue.ts'), 'utf8'),
);

describe('INV-AUTHZ-616 relationship-held capability ids', () => {
  it('publishes exactly the closed list to the relationship holder', () => {
    expect([...stagingFor('relationship_holder')].sort()).toEqual([...listed].sort());
    for (const id of listed) expect(EMITTABLE_CAPABILITY_IDS.has(id)).toBe(true);
  });

  it('gives no relationship id to any role', () => {
    const roles = Object.entries(generated.staging).filter(([role]) => role !== 'relationship_holder');
    const held = roles.flatMap(([, ids]) => ids);
    expect(held.filter((id) => listed.includes(id))).toEqual([]);
  });

  it('refuses a list entry that is not a string literal, and any other id', () => {
    expect(() => relationshipIdsFrom('export const RELATIONSHIP_HELD_OPERATION_IDS = [other] as const;')).toThrow(
      'not a string literal',
    );
    expect(EMITTABLE_CAPABILITY_IDS.has('BP-INVENTED-OWN-READ-001')).toBe(false);
  });

  it('binds both own-record screens to the list, closed to a role label', () => {
    expect(Object.values(RELATIONSHIP_BINDINGS).sort()).toEqual([...listed].sort());
    for (const href of Object.keys(RELATIONSHIP_BINDINGS)) expect(isGrantOnlyRoute(href)).toBe(true);
  });

  it.each(Object.entries(RELATIONSHIP_BINDINGS))(
    'offers and opens %s only to the holder of %s, with or without a role menu',
    (href, id) => {
      const projection = (ids: string[]) => ({ status: 'ready' as const, admitted: new Set(ids), fetchedAtMs: Date.now() });
      // A role menu (every role route open) and a person with no role row at all.
      for (const canAccess of [() => true, (route: string) => route === href]) {
        const menu = buildNavigationItems(canAccess, 'test');
        const offered = (ids: string[]) =>
          filterNavigation(menu, projection(ids), { mode: 'test' }).items.filter((item) => item.href === href);
        expect(offered([id])).toHaveLength(1);
        expect(offered([])).toHaveLength(0);
        expect(offered(['BP-STATEMENT-VIEW-001'])).toHaveLength(0);
      }
      expect(routeAdmittedByGrant(href, projection([id]))).toBe(true);
      expect(routeAdmittedByGrant(href, projection([]))).toBe(false);
      expect(grantHomeRoute(projection([id]))).toBe(href);
      expect(filterNavigation(buildNavigationItems(() => true, 'production'), projection([id]), { mode: 'production' })
        .items.map((item) => item.href)).not.toContain(href);
    },
  );
});
