import { invitationDeliveryBinding } from './invitation-capture-delivery.adapter';
import { inAppInvitationDelivery } from './invitation-in-app-delivery.adapter';

/**
 * INV-SEC-219: in-app delivery is a distinct, effect-free class. It returns
 * 'sent' only when the issuing response can carry a valid link (a configured
 * https portal origin), performs no external effect and is the only delivery
 * port a release-restricted runtime may bind. Capture stays refused there.
 */
const args = {
  tenantId: 't1',
  organizationId: 'o1',
  invitationId: 'i1',
  contactEmail: 'a@school.example',
  token: 'a'.repeat(64),
  expiresAt: new Date('2026-12-20T00:00:00.000Z'),
};
const ORIGIN = 'https://portal.example';

describe('INV-SEC-219 in-app invitation delivery', () => {
  it('is effect-free: sent with a valid origin, failed without one', async () => {
    const ok = inAppInvitationDelivery({ BFF_PORTAL_ORIGIN: ORIGIN });
    expect(await ok.deliver(args)).toBe('sent');
    // `inApp` marks the port so a caller that cannot show a link refuses it.
    expect(Object.keys(ok).sort()).toEqual(['deliver', 'inApp']);
    expect(ok.inApp).toBe(true);
    for (const bad of [undefined, '', 'http://portal.example', 'nope']) {
      const port = inAppInvitationDelivery({ BFF_PORTAL_ORIGIN: bad });
      expect(await port.deliver(args)).toBe('failed');
    }
  });

  it.each([
    { NODE_ENV: 'production' },
    { NODE_ENV: 'staging' },
    {},
    { NODE_ENV: 'development', VERCEL: '1' },
  ])('a restricted runtime %j binds the in-app port', async (runtime) => {
    const binding = invitationDeliveryBinding({
      ...runtime,
      BFF_PORTAL_ORIGIN: ORIGIN,
    });
    expect(await binding.deliver(args)).toBe('sent');
    expect(binding.inApp).toBe(true);
  });

  it('a restricted runtime still refuses capture at boot', () => {
    expect(() =>
      invitationDeliveryBinding({
        NODE_ENV: 'production',
        BFF_PORTAL_ORIGIN: ORIGIN,
        INVITATION_CAPTURE_ENABLED: 'true',
        INVITATION_CAPTURE_FILE: '/tmp/x.jsonl',
      }),
    ).toThrow(
      'Invitation capture is forbidden in a release-restricted runtime',
    );
  });
});
