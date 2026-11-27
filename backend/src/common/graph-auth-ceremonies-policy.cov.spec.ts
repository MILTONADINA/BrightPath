import { buildAuthorizationSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import * as ceremonyCatalogue from '../auth-ceremonies/ceremony-catalogue';
import {
  ceremonyTargetVerdict,
  CEREMONY_ROW_IDS,
  operationClass,
} from './graph-auth-ceremonies-policy-helper';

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
    {
      subjectId: '30000000-0000-4000-8000-0000000000d2',
      assurance,
      leafSchoolId: SCHOOL,
    },
    new Date(NOW),
  );
const need = { capability: CAP, tenantId: TENANT, leafSchoolId: SCHOOL };

describe('ceremonyTargetVerdict principal rows', () => {
  it('allows an admitted principal row when the snapshot holds the exact capability', async () => {
    const row = CEREMONY_ROW_IDS.find(
      (r) => operationClass(r) === 'PRINCIPAL' && r === 'BP-IDENTITY-MFA-001',
    );
    expect(row).toBeDefined();
    expect(
      ceremonyTargetVerdict({
        row: row!,
        env: ON,
        snapshot: await snapshot('aal1'),
        need,
      }),
    ).toEqual({
      allowed: true,
    });
  });
});

describe('ceremonyTargetVerdict authority-changing rows', () => {
  const row = 'BP-IDENTITY-LINK-001';
  const stepUp = {
    stepUp: { purpose: row, atMs: NOW - 1 },
    purpose: row,
    nowMs: NOW,
    maxAgeMs: 300_000,
  };
  let admitted: jest.SpyInstance;

  beforeEach(() => {
    admitted = jest
      .spyOn(ceremonyCatalogue, 'isCeremonyRowAdmitted')
      .mockReturnValue(true);
  });
  afterEach(() => admitted.mockRestore());

  it('classifies the link row as authority changing', () => {
    expect(operationClass(row)).toBe('AUTHORITY_CHANGING');
  });

  it('denies without a step-up input', async () => {
    expect(
      ceremonyTargetVerdict({
        row,
        env: ON,
        snapshot: await snapshot('aal2'),
        need,
      }),
    ).toEqual({ allowed: false, reason: 'NO_STEP_UP' });
  });

  it('denies when the step-up fails the assurance check', async () => {
    expect(
      ceremonyTargetVerdict({
        row,
        env: ON,
        snapshot: await snapshot('aal1'),
        need,
        stepUp,
      }),
    ).toEqual({ allowed: false, reason: 'ASSURANCE' });
  });

  it('allows with aal2 and a fresh purpose-bound step-up', async () => {
    expect(
      ceremonyTargetVerdict({
        row,
        env: ON,
        snapshot: await snapshot('aal2'),
        need,
        stepUp,
      }),
    ).toEqual({ allowed: true });
  });
});
