/**
 * Feature 43 AC6 (J172): a person holding only the stored named grant is offered the screen
 * from the menu and the route table mounts it; without the grant there is no
 * entry, and a release build offers none. The guarded click-through for every
 * bound screen is FR-010.everyBoundScreenEntry.
 */
import { describe, expect, it } from 'vitest';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';
import { workLeaveRoutes } from '@/routes/work-leave.routes';
import { EMITTABLE_CAPABILITY_IDS, emittable } from '@/tests/support/capability-stand-in';

const SCREENS: readonly (readonly [string, string])[] = [
  ['/hr/work-leave/capture-settings', 'employment.capture.configure'],
];

const menu = (ids: Iterable<string>, mode = 'development') =>
  filterNavigation(
    buildNavigationItems(() => true, mode),
    { status: 'ready', admitted: emittable(ids), fetchedAtMs: Date.now() },
    { mode },
  ).items.map((item) => item.href);

describe('Feature 43 AC6 (J172)', () => {
  it.each(SCREENS)('%s is offered to the holder of %s only', (href, id) => {
    expect(menu([id])).toContain(href);
    expect(menu([...EMITTABLE_CAPABILITY_IDS].filter((held) => held !== id))).not.toContain(href);
    expect(menu([id], 'production')).not.toContain(href);
    expect(workLeaveRoutes.map((route) => route.path)).toContain(href);
  });
});
