/**
 * Feature 09 J009/J010 (PROVISIONAL): the holder of the stored
 * communication.dispatch grant drafts audiences and quiet hours, so the menu
 * offers both screens. A person without the grant gets neither.
 */
import { describe, expect, it } from 'vitest';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';
import { emittable } from '@/tests/support/capability-stand-in';

const SCREENS = ['/communication/audiences', '/communication/quiet-hours'];

const offered = (grants: string[], mode: string) =>
  filterNavigation(
    buildNavigationItems(() => true, mode),
    { status: 'ready', admitted: emittable(grants), fetchedAtMs: Date.now() },
    { mode },
  ).items.map((item) => item.href);

describe('J010 communication drafter menu entries', () => {
  it('offers both screens to a holder of the grant', () => {
    expect(offered(['communication.dispatch'], 'test')).toEqual(expect.arrayContaining(SCREENS));
  });

  it('offers neither without the grant', () => {
    for (const href of SCREENS) expect(offered(['recruitment.offer.issue'], 'test')).not.toContain(href);
  });
});
