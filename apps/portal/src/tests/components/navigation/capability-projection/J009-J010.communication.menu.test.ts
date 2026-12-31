/**
 * Feature 09 AC-MENU (J009, J010): a person holding only the stored named grant is offered the screen
 * from the menu and the route table mounts it; without the grant there is no
 * entry, and a release build offers none. The guarded click-through for every
 * bound screen is FR-010.everyBoundScreenEntry.
 */
import { describe, expect, it } from 'vitest';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { NAV_ALSO_ADMITS } from '@/components/navigation/capability-projection/navOperationBindings';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';
import { routePaths } from '@/routes/release-profile-routes';
import { sharedRoutes } from '@/routes/shared.routes';
import { EMITTABLE_CAPABILITY_IDS, emittable } from '@/tests/support/capability-stand-in';

const SCREENS: readonly (readonly [string, string])[] = [
  ['/communication/audiences', 'communication.dispatch'],
  ['/communication/quiet-hours', 'communication.dispatch'],
];

const menu = (ids: Iterable<string>, mode = 'development') =>
  filterNavigation(
    buildNavigationItems(() => true, mode),
    { status: 'ready', admitted: emittable(ids), fetchedAtMs: Date.now() },
    { mode },
  ).items.map((item) => item.href);

describe('Feature 09 AC-MENU (J009, J010)', () => {
  it.each(SCREENS)('%s is offered to the holder of %s only', (href, id) => {
    expect(menu([id])).toContain(href);
    expect(menu([...EMITTABLE_CAPABILITY_IDS].filter((held) => held !== id && held !== NAV_ALSO_ADMITS[href]))).not.toContain(href);
    expect(menu([id], 'production')).not.toContain(href);
    expect(routePaths(sharedRoutes).map((path) => ({ path })).map((route) => route.path)).toContain(href);
  });

  it.each([
    ['/communication/audiences', 'BP-COMMS-AUDIENCE-PUBLISH-001'],
    ['/communication/quiet-hours', 'BP-COMMS-QUIET-HOURS-SIGN-001'],
  ])('%s stays offered to the named approver (%s)', (href, id) => {
    expect(menu([id])).toContain(href);
    expect(menu([id], 'production')).not.toContain(href);
  });
});
