/**
 * INV-AUTHZ-616: the ids a live relationship holds come from the backend's
 * closed list alone, belong to no role, and open no screen for a role label.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { relationshipIdsFrom } from '../../../../../scripts/generate-portal-capability-ids.mjs';
import { isGrantOnlyRoute } from '@/components/navigation/capability-projection/grantRouting';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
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
    for (const href of ['/student/fees', '/parent/child-fees']) {
      expect(listed).toContain(NAV_OPERATION_BINDINGS[href]);
      expect(isGrantOnlyRoute(href)).toBe(true);
    }
  });
});
