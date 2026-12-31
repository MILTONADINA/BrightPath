import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';
import { RELEASE_OPERATION_ID_PATTERN } from '../common/decorators/release-operation.decorator';

describe('FIRST-SCHOOL-ENTITLEMENT G1 exact activation bindings', () => {
  it.each([
    [
      'platform.tenant.subscription_activate',
      'POST /api/v1/platform/tenants/:tenantId/subscriptions',
      'ZERO_OR_ONE',
      'INTENT_ID',
    ],
    [
      'platform.tenant.activation_offers_read',
      'GET /api/v1/platform/tenants/:tenantId/activation-offers',
      'NONE',
      'NONE',
    ],
  ])(
    'catalogues %s without opening a sibling operation',
    (id, binding, effect, idempotency) => {
      expect(id).toMatch(RELEASE_OPERATION_ID_PATTERN);
      const matches = RELEASE_CATALOGUE_ENTRIES.filter(
        (entry) => entry.catalogue_operation_id === id,
      );
      expect(matches).toHaveLength(1);
      expect(matches[0]).toMatchObject({
        binding,
        requirement_id: 'BP-SAAS-ACTIVATE-001',
        operation_class: 'BUSINESS_HTTP',
        scope_kind: 'PUBLICATION',
        authentication_class: 'CONTROL_PLANE',
        effect_class: effect,
        idempotency,
        gates: expect.arrayContaining([
          'bff-session-csrf',
          'live-platform-grant',
          'recent-reauth',
          'aal2',
          'validated-tenant-leaf',
          'manifest-admission',
        ]),
      });
    },
  );

  it('keeps trials refused on their own pending id and the prototype outside the typed catalogue', () => {
    const bindings = RELEASE_CATALOGUE_ENTRIES.map((entry) => entry.binding);
    // J032: the operator screen names the route; no release may run it.
    expect(
      RELEASE_CATALOGUE_ENTRIES.filter(
        (entry) =>
          entry.binding === 'POST /api/v1/platform/tenants/:tenantId/trials',
      ),
    ).toEqual([
      expect.objectContaining({
        requirement_id: 'BP-OPERATOR-START-TRIAL-001',
        deny_only: true,
      }),
    ]);
    expect(bindings).not.toContain('POST /api/v1/entitlements/subscription');
  });
});
