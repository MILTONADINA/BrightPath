import { asTx } from '../common/testing/prisma-double.spec-helper';
import {
  grantTables,
  staffGrant,
  TEACHER,
  TENANT,
} from './lms-named-grant.spec-helper';
import { LmsOfflineCapabilityService } from './lms-offline-capability.service';

describe('LmsOfflineCapabilityService', () => {
  it('OWNER-GRANT-001 FR-013: a staff member with no named grant holds no offline capability', async () => {
    const granted = await new LmsOfflineCapabilityService(
      asTx(grantTables([staffGrant()])),
      { user: { sub: TEACHER, tenant_id: TENANT } },
    ).has(TENANT, 'school-x', TEACHER, 'lms.offline.preload.authorize');
    expect(granted).toBe(false);
  });
});
