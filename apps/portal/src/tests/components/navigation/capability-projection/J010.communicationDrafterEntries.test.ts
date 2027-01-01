/**
 * Feature 09 J009/J010 (PROVISIONAL): the holder of the stored
 * communication.dispatch grant drafts audiences and quiet hours, so the menu
 * offers all three screens (J009, J010). A person without the grant gets neither.
 */
import { describe, expect, it } from 'vitest';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';
import { emittable } from '@/tests/support/capability-stand-in';

const SCREENS = [
  '/communication/audiences',
  '/communication/quiet-hours',
  '/communication/recipient-links',
];

const offered = (grants: string[], mode: string) =>
  filterNavigation(
    buildNavigationItems(() => true, mode),
    { status: 'ready', admitted: emittable(grants), fetchedAtMs: Date.now() },
    { mode }
  ).items.map((item) => item.href);

describe('J010 communication drafter menu entries', () => {
  it('offers both screens to a holder of the grant', () => {
    expect(offered(['communication.dispatch'], 'test')).toEqual(expect.arrayContaining(SCREENS));
  });

  it('offers none without the grant', () => {
    for (const href of SCREENS)
      expect(offered(['recruitment.offer.issue'], 'test')).not.toContain(href);
  });
});

describe('J010 named signer menu entries', () => {
  it.each([
    ['BP-COMMS-AUDIENCE-PUBLISH-001', '/communication/audiences'],
    ['BP-COMMS-QUIET-HOURS-SIGN-001', '/communication/quiet-hours'],
  ])('offers a person the server answers %s the screen', (id, href) => {
    expect(offered([id], 'test')).toContain(href);
  });
});
