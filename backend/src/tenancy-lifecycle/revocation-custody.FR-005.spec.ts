/**
 * Feature 36 FR-005 (BP-REVOCATION-001): cached data and unsynced intent are
 * locked, quarantined, exported or purged only under an explicit, approved,
 * in-force custody policy row; absent policy means lock + quarantine, never
 * purge; a revoked principal can never use the exceptional export/purge paths.
 */
import { ErrorCode } from '../common/errors/error-codes';
import {
  authorizeCustodyAction,
  type CustodyPolicyRow,
  type CustodySubject,
  decideRevocationCustody,
  DenyAllCustodyExceptionGrants,
  NoCustodyPolicy,
} from './revocation-custody.policy';
import {
  ADMIN_A,
  PRINCIPAL_A1,
  TENANT_A,
  TENANT_B,
} from './testing/two-tenant.fixture';

const NOW = new Date('2026-11-12T08:00:00Z');
const subject = (over: Partial<CustodySubject> = {}): CustodySubject => ({
  tenantId: TENANT_A,
  revokedPrincipalId: PRINCIPAL_A1,
  dataClass: 'attendance_marks',
  hasUnsyncedIntent: true,
  ...over,
});
const policy = (over: Partial<CustodyPolicyRow> = {}): CustodyPolicyRow => ({
  policy_ref: 'LB-08#attendance_marks@1',
  version: 1,
  data_class: 'attendance_marks',
  cached_data_action: 'purge',
  unsynced_intent_action: 'export',
  approved_ref: 'COUNSEL-MATRIX-2026-11-27',
  valid_from: new Date('2026-11-01T00:00:00Z'),
  valid_to: null,
  ...over,
});
const codeOf = (p: Promise<unknown>) =>
  p.then(
    () => 'ok',
    (e: any) => e.code,
  );
const grantAll = { isGranted: jest.fn(async () => true) };

describe('FR-005 custody decisions after revocation', () => {
  it('absent policy: lock cached data, quarantine unsynced intent, never purge', async () => {
    const shipped = await new NoCustodyPolicy().policyFor();
    expect(decideRevocationCustody(subject(), shipped, NOW)).toEqual({
      cachedData: 'lock',
      unsyncedIntent: 'quarantine',
      policyRef: null,
    });
    expect(
      decideRevocationCustody(subject({ hasUnsyncedIntent: false }), null, NOW)
        .unsyncedIntent,
    ).toBeNull();
  });

  it.each([
    ['a draft (unapproved) row', { approved_ref: null }],
    ['a blank approval', { approved_ref: '  ' }],
    ['another data class', { data_class: 'grades' }],
    [
      'a row not yet in force',
      { valid_from: new Date('2026-12-01T00:00:00Z') },
    ],
    ['an expired row', { valid_to: new Date('2026-11-12T08:00:00Z') }],
    ['an unknown action', { cached_data_action: 'shred' as any }],
  ])('%s falls back to lock + quarantine', (_label, over) => {
    expect(decideRevocationCustody(subject(), policy(over), NOW)).toEqual({
      cachedData: 'lock',
      unsyncedIntent: 'quarantine',
      policyRef: null,
    });
  });

  it('an approved in-force row decides exactly what it says', () => {
    expect(decideRevocationCustody(subject(), policy(), NOW)).toEqual({
      cachedData: 'purge',
      unsyncedIntent: 'export',
      policyRef: 'LB-08#attendance_marks@1',
    });
  });
});

describe('FR-005 exceptional custody paths', () => {
  it('lock and quarantine are server-imposed and need no actor', async () => {
    const decision = decideRevocationCustody(subject(), null, NOW);
    const grants = new DenyAllCustodyExceptionGrants();
    await expect(
      codeOf(
        authorizeCustodyAction(
          grants,
          subject(),
          decision,
          { action: 'lock', target: 'cached_data' },
          null,
        ),
      ),
    ).resolves.toBe('ok');
    await expect(
      codeOf(
        authorizeCustodyAction(
          grants,
          subject(),
          decision,
          { action: 'quarantine', target: 'unsynced_intent' },
          null,
        ),
      ),
    ).resolves.toBe('ok');
  });

  it('without a policy, purge and export are refused for everyone', async () => {
    const decision = decideRevocationCustody(subject(), null, NOW);
    for (const action of ['purge', 'export'] as const) {
      await expect(
        codeOf(
          authorizeCustodyAction(
            grantAll,
            subject(),
            decision,
            { action, target: 'cached_data' },
            { userId: ADMIN_A, tenantId: TENANT_A },
          ),
        ),
      ).resolves.toBe(ErrorCode.REVOCATION_CUSTODY_PATH_DENIED);
    }
  });

  it('the revoked principal can never run export or purge, even when the policy decides it', async () => {
    const decision = decideRevocationCustody(subject(), policy(), NOW);
    await expect(
      codeOf(
        authorizeCustodyAction(
          grantAll,
          subject(),
          decision,
          { action: 'purge', target: 'cached_data' },
          { userId: PRINCIPAL_A1, tenantId: TENANT_A },
        ),
      ),
    ).resolves.toBe(ErrorCode.REVOCATION_CUSTODY_PATH_DENIED);
    await expect(
      codeOf(
        authorizeCustodyAction(
          grantAll,
          subject(),
          decision,
          { action: 'export', target: 'unsynced_intent' },
          { userId: PRINCIPAL_A1, tenantId: TENANT_A },
        ),
      ),
    ).resolves.toBe(ErrorCode.REVOCATION_CUSTODY_PATH_DENIED);
  });

  it('a separately granted same-tenant actor may run exactly the decided action and nothing else', async () => {
    const decision = decideRevocationCustody(subject(), policy(), NOW);
    const actor = { userId: ADMIN_A, tenantId: TENANT_A };
    await expect(
      codeOf(
        authorizeCustodyAction(
          grantAll,
          subject(),
          decision,
          { action: 'purge', target: 'cached_data' },
          actor,
        ),
      ),
    ).resolves.toBe('ok');
    await expect(
      codeOf(
        authorizeCustodyAction(
          grantAll,
          subject(),
          decision,
          { action: 'purge', target: 'unsynced_intent' },
          actor,
        ),
      ),
    ).resolves.toBe(ErrorCode.REVOCATION_CUSTODY_PATH_DENIED);
    await expect(
      codeOf(
        authorizeCustodyAction(
          new DenyAllCustodyExceptionGrants(),
          subject(),
          decision,
          { action: 'purge', target: 'cached_data' },
          actor,
        ),
      ),
    ).resolves.toBe(ErrorCode.REVOCATION_CUSTODY_PATH_DENIED);
    await expect(
      codeOf(
        authorizeCustodyAction(
          grantAll,
          subject(),
          decision,
          { action: 'purge', target: 'cached_data' },
          { userId: ADMIN_A, tenantId: TENANT_B },
        ),
      ),
    ).resolves.toBe(ErrorCode.RESOURCE_NOT_FOUND);
  });
});

describe('BP-REVOCATION-001 FR-005 custody of cached data and local intent', () => {
  it('BP-REVOCATION-001 FR-005: absent policy locks and quarantines, an approved row decides, and the revoked principal cannot use purge or export', async () => {
    expect(decideRevocationCustody(subject(), null, NOW)).toEqual({
      cachedData: 'lock',
      unsyncedIntent: 'quarantine',
      policyRef: null,
    });
    const decision = decideRevocationCustody(subject(), policy(), NOW);
    expect(decision).toEqual({
      cachedData: 'purge',
      unsyncedIntent: 'export',
      policyRef: 'LB-08#attendance_marks@1',
    });
    await expect(
      codeOf(
        authorizeCustodyAction(
          grantAll,
          subject(),
          decision,
          { action: 'purge', target: 'cached_data' },
          { userId: PRINCIPAL_A1, tenantId: TENANT_A },
        ),
      ),
    ).resolves.toBe(ErrorCode.REVOCATION_CUSTODY_PATH_DENIED);
    await expect(
      codeOf(
        authorizeCustodyAction(
          grantAll,
          subject(),
          decision,
          { action: 'purge', target: 'cached_data' },
          { userId: ADMIN_A, tenantId: TENANT_A },
        ),
      ),
    ).resolves.toBe('ok');
  });
});
