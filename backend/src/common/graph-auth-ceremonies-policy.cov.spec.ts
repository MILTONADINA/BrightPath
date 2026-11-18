import { buildAuthorizationSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { ceremonyTargetVerdict, CEREMONY_ROW_IDS, operationClass } from './graph-auth-ceremonies-policy-helper';

const ON = { BFF_WEB_SESSION_ENABLED: 'true', BFF_CEREMONIES_ENABLED: 'true' };
const TENANT = '10000000-0000-4000-8000-0000000000d2';
const SCHOOL = '20000000-0000-4000-8000-0000000000d2';
const NOW = 1_800_000_000_000;
const CAP = 'identity.mfa.manage';

const snapshot = (assurance: 'aal1' | 'aal2') =>
  buildAuthorizationSnapshot(
    {
      user: async () => ({ active: true, tenantId: TENANT }),
      tenant: async () => ({ active: true, subscriptionActive: true }),
      grants: async () => [CAP],
      revoked: async () => false,
    },
    { subjectId: '30000000-0000-4000-8000-0000000000d2', assurance, leafSchoolId: SCHOOL },
    new Date(NOW),
  );
const need = { capability: CAP, tenantId: TENANT, leafSchoolId: SCHOOL };

describe('ceremonyTargetVerdict principal rows', () => {
  it('allows an admitted principal row when the snapshot holds the exact capability', async () => {
    const row = CEREMONY_ROW_IDS.find((r) => operationClass(r) === 'PRINCIPAL' && r === 'BP-IDENTITY-MFA-001');
    expect(row).toBeDefined();
    expect(ceremonyTargetVerdict({ row: row!, env: ON, snapshot: await snapshot('aal1'), need })).toEqual({
      allowed: true,
    });
  });
});
