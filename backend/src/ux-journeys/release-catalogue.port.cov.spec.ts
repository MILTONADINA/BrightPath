import {
  DenyAllUxOperationGrants,
  UnsignedUxReleaseCatalogue,
  type UxOperationGrantPort,
} from './release-catalogue.port';
import { DenyAllUxJourneysCapabilityGrants } from './ux-journeys-capability-grants.port';

describe('default ux journey ports', () => {
  it('publishes nothing and grants nothing', async () => {
    await expect(new UnsignedUxReleaseCatalogue().current()).resolves.toEqual({
      releaseState: 'AUTHORITY_UNAVAILABLE',
      published: [],
    });
    await expect(
      new UnsignedUxReleaseCatalogue().currentPlatform(),
    ).resolves.toEqual({
      releaseState: 'AUTHORITY_UNAVAILABLE',
      published: [],
    });
    await expect(
      new UnsignedUxReleaseCatalogue().currentPlatform(),
    ).resolves.toEqual(await new UnsignedUxReleaseCatalogue().current());
    const deny: UxOperationGrantPort = new DenyAllUxOperationGrants();
    await expect(
      deny.grantedPlatformOperations(
        'u',
        'portal',
        new Set(['BP-GRANT-ISSUE-001']),
      ),
    ).resolves.toEqual(new Set());
    await expect(
      new DenyAllUxJourneysCapabilityGrants().grantedOrganizationId(
        't',
        'u',
        'support.handoff.create' as never,
      ),
    ).resolves.toBeNull();
  });
});
