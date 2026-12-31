/**
 * Feature 33 AC-SCHOOL-MENU: each specialist security screen is offered only for its own
 * list operation, the route table mounts it, and a release build offers none.
 */
import { describe, expect, it } from 'vitest';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';
import { supportRoutes } from '@/routes/support.routes';
import { EMITTABLE_CAPABILITY_IDS, emittable } from '@/tests/support/capability-stand-in';

const SCREENS: readonly (readonly [string, string])[] = [
  ['/security/entry-procedures', 'security.entry_procedure.draft.read'],
  ['/security/retention-policies', 'security.retention_policy.draft.read'],
  ['/security/round-appointments', 'security.round.assignment.read'],
];

const menu = (ids: Iterable<string>, mode = 'development') =>
  filterNavigation(
    buildNavigationItems(() => true, mode),
    { status: 'ready', admitted: emittable(ids), fetchedAtMs: Date.now() },
    { mode }
  ).items.map((item) => item.href);

describe('Feature 33 AC-SCHOOL-MENU', () => {
  it.each(SCREENS)('%s is offered to the holder of %s only', (href, id) => {
    expect(menu([id])).toContain(href);
    expect(menu([...EMITTABLE_CAPABILITY_IDS].filter((held) => held !== id))).not.toContain(href);
    expect(menu([id], 'production')).not.toContain(href);
    expect(supportRoutes.map((route) => route.path)).toContain(href);
  });
});
