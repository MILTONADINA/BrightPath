/**
 * Feature 33 AC-MENU (J129, J131): a person holding only the stored named grant is offered the screen
 * from the menu and the route table mounts it; without the grant there is no
 * entry, and a release build offers none. The guarded click-through for every
 * bound screen is FR-010.everyBoundScreenEntry.
 */
import { describe, expect, it } from 'vitest';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';
import { NAV_ALSO_ADMITS } from '@/components/navigation/capability-projection/navOperationBindings';
import { supportRoutes } from '@/routes/support.routes';
import { EMITTABLE_CAPABILITY_IDS, emittable } from '@/tests/support/capability-stand-in';

const SCREENS: readonly (readonly [string, string])[] = [
  ['/security/entry-procedures', 'security.visitor.record'],
  ['/security/retention-policies', 'security.visitor.record'],
];

const menu = (ids: Iterable<string>, mode = 'development') =>
  filterNavigation(
    buildNavigationItems(() => true, mode),
    { status: 'ready', admitted: emittable(ids), fetchedAtMs: Date.now() },
    { mode },
  ).items.map((item) => item.href);

describe('Feature 33 AC-MENU (J129, J131)', () => {
  it.each(SCREENS)('%s is offered to the holder of %s only', (href, id) => {
    expect(menu([id])).toContain(href);
    expect(menu([...EMITTABLE_CAPABILITY_IDS].filter((held) => held !== id && held !== NAV_ALSO_ADMITS[href]))).not.toContain(href);
    expect(menu([id], 'production')).not.toContain(href);
    expect(supportRoutes.map((route) => route.path)).toContain(href);
  });

  it('the retention screen is also offered to a round grant holder', () => {
    expect(menu(['security.round.record'])).toContain('/security/retention-policies');
    expect(menu(['security.round.record'])).not.toContain('/security/entry-procedures');
  });
});
