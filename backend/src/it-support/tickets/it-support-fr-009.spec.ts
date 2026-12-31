/**
 * FR-009 (BP-ICT-SUPPORT-AUTHORITY-001): the ICT support capability set is its
 * own operation set and never implies, includes or converts to secret
 * inspection, impersonation, identity recovery, provider activation,
 * production access or release authority.
 */
import {
  ALL_ICT_CAPABILITIES,
  ICT_CAPABILITY as C,
  ICT_CAPABILITY_IMPLIES,
  ICT_EXCLUDED_AUTHORITIES,
  ICT_INTEGRATION_CAPABILITIES,
  ICT_SUPPORT_CAPABILITIES,
  assertIctCapabilityClosure,
  resolveIctCapabilityScope,
} from '../../common/capabilities/ict-support.capabilities';
import { requireIctActor } from './ict-ticket-access.helper';

describe('feature 20 BP-ICT-SUPPORT-AUTHORITY-001 FR-009 ICT capability set is closed and separate', () => {
  it('contains exactly the helpdesk operations', () => {
    expect([...ICT_SUPPORT_CAPABILITIES].sort()).toEqual([
      'ict.inventory.read',
      'ict.inventory.write',
      'ict.service.read',
      'ict.service.write',
      'ict.ticket.assign',
      'ict.ticket.close',
      'ict.ticket.create',
      'ict.ticket.read',
    ]);
  });

  it('shares nothing with the excluded authorities or the integration triple', () => {
    expect(Array.from(ICT_EXCLUDED_AUTHORITIES).length).toBeGreaterThan(0);
    for (const excluded of ICT_EXCLUDED_AUTHORITIES)
      expect(ALL_ICT_CAPABILITIES).not.toContain(excluded);
    for (const cap of ICT_SUPPORT_CAPABILITIES)
      expect(ICT_INTEGRATION_CAPABILITIES).not.toContain(cap);
  });

  it('every capability implies only itself', () => {
    for (const cap of ALL_ICT_CAPABILITIES)
      expect(ICT_CAPABILITY_IMPLIES[cap]).toEqual([cap]);
    expect(() => assertIctCapabilityClosure()).not.toThrow();
  });

  it('the closure assertion rejects an implication of an excluded authority', () => {
    expect(() =>
      assertIctCapabilityClosure({
        [C.TICKET_CLOSE]: [C.TICKET_CLOSE, 'identity.impersonate'],
      }),
    ).toThrow(/excluded/);
    expect(() =>
      assertIctCapabilityClosure({ [C.TICKET_ASSIGN]: [C.TICKET_CLOSE] }),
    ).toThrow(/only itself/);
  });

  it('a grant of an excluded authority or a sibling capability grants no ICT operation', () => {
    const grants = ICT_EXCLUDED_AUTHORITIES.map((capability) => ({
      capability,
      organization_id: 'leaf',
    }));
    for (const cap of ALL_ICT_CAPABILITIES) {
      expect(resolveIctCapabilityScope(grants, cap)).toMatchObject({
        tenantWide: false,
        organizationIds: [],
      });
    }
    expect(
      resolveIctCapabilityScope(
        [{ capability: C.TICKET_ASSIGN, organization_id: 'leaf' }],
        C.TICKET_CLOSE,
      ).organizationIds,
    ).toEqual([]);
  });

  it('an impersonated session cannot exercise any ICT operation', () => {
    expect(() =>
      requireIctActor(
        {
          sub: 'u',
          tenant_id: 't',
          actorSub: 'support',
          impersonationSessionId: 's',
        },
        'op',
      ),
    ).toThrow();
    expect(() =>
      requireIctActor({ sub: 'u', tenant_id: 't', actorSub: 'other' }, 'op'),
    ).toThrow();
  });
});
