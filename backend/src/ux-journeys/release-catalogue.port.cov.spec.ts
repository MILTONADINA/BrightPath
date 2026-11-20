import { UnsignedUxReleaseCatalogue } from './release-catalogue.port';
import { DenyAllUxJourneysCapabilityGrants } from './ux-journeys-capability-grants.port';

describe('default ux journey ports', () => {
  it('publishes nothing and grants nothing', async () => {
    await expect(new UnsignedUxReleaseCatalogue().current()).resolves.toEqual({
      releaseState: 'AUTHORITY_UNAVAILABLE',
      published: [],
    });
    await expect(
      new DenyAllUxJourneysCapabilityGrants().grantedOrganizationId(
        't',
        'u',
        'support.handoff.create' as never,
      ),
    ).resolves.toBeNull();
  });
});
