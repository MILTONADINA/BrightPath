import { LmsOfflineCapabilityService } from './lms-offline-capability.service';

describe('LmsOfflineCapabilityService', () => {
  it('grants nothing while OWNER-GRANT-001 is open', async () => {
    const granted = await new LmsOfflineCapabilityService().has(
      'tenant-1',
      'org-1',
      'actor-1',
      'release.lms.claims.read',
    );
    expect(granted).toBe(false);
  });
});
