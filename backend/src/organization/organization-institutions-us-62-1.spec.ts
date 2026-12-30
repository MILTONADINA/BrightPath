import { DEFAULT_INSTITUTION_ACTIVATION_SOURCE } from './organization-activation-applicability.helper';
import {
  ALL_SETUP_OPERATIONS,
  OWNER_TENANT_WIDE,
  activationSource,
  actor,
  buildServices,
  createDto,
} from './organization-institutions-spec-fixture';

/** US-62.1 Gherkin: "Changing institution type enables nothing" (BP-BLUEPRINT-0495-AC-001). */
describe('US-62.1 BP-BLUEPRINT-0495-AC-001: Changing institution type enables nothing', () => {
  it.each(['UNIVERSITY', 'TVET'] as const)(
    'Given an institution changed to %s, When discovery, reads, exports, jobs and providers are probed, Then all stay denied',
    async (type) => {
      const tier = `institution_model.tier.${type.toLowerCase()}`;
      const s = buildServices(
        OWNER_TENANT_WIDE,
        activationSource([...ALL_SETUP_OPERATIONS, tier]),
      );
      const leaf = (
        await s.institutions.create(
          actor,
          createDto({ institution_type: 'SECONDARY' }),
          'k',
        )
      ).organization_id;
      await s.taxonomy.append(
        actor,
        leaf,
        {
          intent_id: '12121212-1212-4212-8212-121212121212',
          base_version_no: 1,
          institution_type: type,
        },
        'k2',
      );
      for (const op of [
        'discovery.institutions',
        'records.read',
        'records.export',
        'jobs.run',
        'providers.dispatch',
      ]) {
        expect(
          (await s.taxonomy.operationAccess(actor, leaf, op)).allowed,
        ).toBe(false);
      }
    },
  );

  it('with the production source (no signed profile, PENDING cells) every setup route is disabled', async () => {
    const s = buildServices(
      OWNER_TENANT_WIDE,
      DEFAULT_INSTITUTION_ACTIVATION_SOURCE,
    );
    await expect(
      s.institutions.create(actor, createDto(), 'k'),
    ).rejects.toMatchObject({
      status: 404,
      code: 'RELEASE.OPERATION.DISABLED',
    });
    expect(s.calls).toHaveLength(0);
  });
});
