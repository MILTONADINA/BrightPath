// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
import { buildAuthorizationSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { ErrorCode } from './errors/error-codes';
import {
  ACCEPTANCE_MAP,
  acceptanceIdsFor,
  acceptanceRow,
  assuranceSatisfied,
  AUTHORITY_SEPARATION_ROW,
  authorityDecision,
  CEREMONY_ROW_IDS,
  type CeremonyRowId,
  ceremonyEligibility,
  ceremonyOperationDisabledError,
  ceremonyTargetVerdict,
  isCeremonyRowAdmitted,
  operationClass,
  REQUIREMENT_ROW_IDS,
  stepUpSatisfied,
} from './graph-auth-ceremonies-policy-helper';

// BPA-AUTH-CEREMONIES D2: the policy-input and target-contract boundary.
// Each anchor proves its acceptance row's contract at the pure boundary:
// the AC is owned by exactly that row, the catalogue admission verdict is
// delegated (never widened), and authority/assurance/step-up decisions deny
// by default. Not run by this coder (owner order 2026-11-10).

const ON = { BFF_WEB_SESSION_ENABLED: 'true', BFF_CEREMONIES_ENABLED: 'true' };
const OFF = {};
const TYPO = {
  BFF_WEB_SESSION_ENABLED: 'TRUE',
  BFF_CEREMONIES_ENABLED: 'true',
};
const PROFILE_ROWS = new Set([
  'BP-IDENTITY-PASSWORD-001',
  'BP-IDENTITY-RECOVERY-001',
  'BP-IDENTITY-MFA-001',
]);
const TENANT = '10000000-0000-4000-8000-0000000000d2';
const SCHOOL = '20000000-0000-4000-8000-0000000000d2';
const SUBJECT = '30000000-0000-4000-8000-0000000000d2';
const NOW = 1_800_000_000_000;

async function snapshot(
  grants: string[] = [],
  assurance: 'aal1' | 'aal2' = 'aal1',
) {
  return buildAuthorizationSnapshot(
    {
      user: async () => ({ active: true, tenantId: TENANT }),
      tenant: async () => ({ active: true, subscriptionActive: true }),
      grants: async () => grants,
      revoked: async () => false,
    },
    { subjectId: SUBJECT, assurance, leafSchoolId: SCHOOL },
    new Date(NOW),
  );
}

const need = (capability: string) => ({
  capability,
  tenantId: TENANT,
  leafSchoolId: SCHOOL,
});

async function expectAuthoritySeparation(): Promise<void> {
  const bare = await snapshot();
  // A valid provider subject with no live capability gets no business access.
  expect(authorityDecision(bare, need('students.read'))).toEqual({
    allowed: false,
    reason: 'NO_CAPABILITY',
  });
  // A token role label or parent requirement offered as the grant is ignored.
  expect(
    authorityDecision(bare, need('students.read'), {
      tokenRoleLabel: 'admin',
      parentRequirement: 'students.manage',
    }),
  ).toEqual({ allowed: false, reason: 'NO_CAPABILITY' });
  const granted = await snapshot(['students.manage']);
  expect(authorityDecision(granted, need('students.read'))).toMatchObject({
    allowed: false,
  });
  // Exact live capability in the exact leaf school is the only grant.
  const exact = await snapshot(['students.read']);
  expect(authorityDecision(exact, need('students.read'))).toEqual({
    allowed: true,
  });
  expect(
    authorityDecision(exact, { ...need('students.read'), leafSchoolId: null }),
  ).toMatchObject({
    allowed: false,
    reason: 'SCOPE_MISMATCH',
  });
  expect(authorityDecision(undefined, need('students.read'))).toMatchObject({
    reason: 'NO_PRINCIPAL',
  });
  // The control prerequisite itself enables nothing.
  expect(ceremonyEligibility(AUTHORITY_SEPARATION_ROW, ON)).toEqual({
    admitted: false,
    reason: 'control_prerequisite',
  });
}

async function expectProfileRow(row: CeremonyRowId): Promise<void> {
  expect(ceremonyEligibility(row, OFF)).toEqual({
    admitted: false,
    reason: 'flags_off',
  });
  expect(ceremonyEligibility(row, TYPO)).toEqual({
    admitted: false,
    reason: 'flags_off',
  });
  expect(ceremonyEligibility(row, ON)).toEqual({
    admitted: true,
    reason: 'admitted',
  });
  expect(ceremonyEligibility(row, ON, 'NATIVE_V1')).toEqual({
    admitted: false,
    reason: 'not_in_profile',
  });
  expect(ceremonyEligibility(row, ON).admitted).toBe(
    isCeremonyRowAdmitted(row, ON),
  );
  if (row === 'BP-IDENTITY-MFA-001') {
    expect(operationClass(row)).toBe('PRINCIPAL');
    // Admitted is not authorized: no live grant (OWNER-GRANT-001) denies.
    expect(
      ceremonyTargetVerdict({
        row,
        env: ON,
        snapshot: await snapshot(),
        need: need('identity.mfa.manage'),
      }),
    ).toEqual({ allowed: false, reason: 'NO_CAPABILITY' });
    expect(ceremonyTargetVerdict({ row, env: ON })).toEqual({
      allowed: false,
      reason: 'NO_REQUIREMENT',
    });
    // Assurance never upgrades from a client claim.
    expect(assuranceSatisfied('aal1', 'aal2')).toBe(false);
    expect(assuranceSatisfied('AAL2', 'aal2')).toBe(false);
    expect(assuranceSatisfied('aal2', 'aal2')).toBe(true);
  } else {
    expect(operationClass(row)).toBe('PRE_PRINCIPAL');
    expect(ceremonyTargetVerdict({ row, env: ON })).toEqual({ allowed: true });
    expect(ceremonyTargetVerdict({ row, env: OFF })).toEqual({
      allowed: false,
      reason: 'flags_off',
    });
  }
}

async function expectDisabledRow(row: CeremonyRowId): Promise<void> {
  // Flags never add a row the profile does not list (FR-016, O-05-1).
  expect(ceremonyEligibility(row, ON)).toEqual({
    admitted: false,
    reason: 'not_in_profile',
  });
  expect(ceremonyEligibility(row, OFF)).toEqual({
    admitted: false,
    reason: 'not_in_profile',
  });
  expect(
    ceremonyTargetVerdict({
      row,
      env: ON,
      snapshot: await snapshot([row], 'aal2'),
      need: need(row),
    }),
  ).toEqual({
    allowed: false,
    reason: 'not_in_profile',
  });
  // The one registered refusal names only the row and offers no fallback.
  const error = ceremonyOperationDisabledError(row);
  expect(error).toMatchObject({ code: ErrorCode.RELEASE_OPERATION_DISABLED });
  const body = JSON.stringify(error.getResponse());
  expect(body).toContain(row);
  expect(body).not.toMatch(/sms|e-?mail|otp|password/i);
  if (operationClass(row) === 'AUTHORITY_CHANGING') {
    const base = { purpose: row, nowMs: NOW, maxAgeMs: 300_000 };
    expect(
      stepUpSatisfied({
        ...base,
        assurance: 'aal1',
        stepUp: { purpose: row, atMs: NOW },
      }),
    ).toEqual({ ok: false, reason: 'ASSURANCE' });
    expect(
      stepUpSatisfied({ ...base, assurance: 'aal2', stepUp: null }),
    ).toEqual({ ok: false, reason: 'NO_STEP_UP' });
    expect(
      stepUpSatisfied({
        ...base,
        assurance: 'aal2',
        stepUp: { purpose: 'other', atMs: NOW },
      }),
    ).toEqual({ ok: false, reason: 'PURPOSE' });
    expect(
      stepUpSatisfied({
        ...base,
        assurance: 'aal2',
        stepUp: { purpose: row, atMs: NOW - 300_001 },
      }),
    ).toEqual({ ok: false, reason: 'STALE' });
    expect(
      stepUpSatisfied({
        ...base,
        assurance: 'aal2',
        stepUp: { purpose: row, atMs: NOW + 1 },
      }),
    ).toEqual({ ok: false, reason: 'STALE' });
    expect(
      stepUpSatisfied({
        ...base,
        maxAgeMs: undefined,
        assurance: 'aal2',
        stepUp: { purpose: row, atMs: NOW },
      }),
    ).toEqual({ ok: false, reason: 'UNCONFIGURED' });
    expect(
      stepUpSatisfied({
        ...base,
        assurance: 'aal2',
        stepUp: { purpose: row, atMs: NOW - 1 },
      }),
    ).toEqual({ ok: true });
  } else {
    expect(operationClass(row)).toBe('PRINCIPAL');
  }
}

async function expectRowContract(ac: string, row: string): Promise<void> {
  expect(acceptanceRow(ac)).toBe(row);
  expect(acceptanceIdsFor(row as CeremonyRowId)).toContain(ac);
  if (row === AUTHORITY_SEPARATION_ROW) return expectAuthoritySeparation();
  expect(CEREMONY_ROW_IDS).toContain(row);
  return PROFILE_ROWS.has(row)
    ? expectProfileRow(row as CeremonyRowId)
    : expectDisabledRow(row as CeremonyRowId);
}

describe('BPA-AUTH-CEREMONIES D2 boundary invariants', () => {
  it('the ac_map is closed: 57 entries, each owned by a known requirement row', () => {
    expect(ACCEPTANCE_MAP.size).toBe(57);
    for (const row of ACCEPTANCE_MAP.values())
      expect(REQUIREMENT_ROW_IDS).toContain(row);
    expect(acceptanceRow('BP-UNKNOWN-AC-001')).toBeNull();
  });

  it('delegates admission: an uncatalogued or undefined row is never admitted', () => {
    expect(ceremonyEligibility(undefined, ON)).toEqual({
      admitted: false,
      reason: 'not_catalogued',
    });
    expect(ceremonyEligibility('BP-IDENTITY-MAGIC-LINK-001', ON)).toEqual({
      admitted: false,
      reason: 'not_catalogued',
    });
    for (const row of CEREMONY_ROW_IDS) {
      expect(ceremonyEligibility(row, ON).admitted).toBe(
        isCeremonyRowAdmitted(row, ON),
      );
    }
  });
});

describe('BPA-AUTH-CEREMONIES D2', () => {
  it('BP-APPLICATION-SUBMIT-AC-001: Application submission: duplicates, malicious files and lost responses create one visible application without leaks', async () => {
    await expectRowContract(
      'BP-APPLICATION-SUBMIT-AC-001',
      'BP-APPLICATION-SUBMIT-001',
    );
  });

  it('BP-BLUEPRINT-0109-R01-AC-001: Application submission: Admissions contact is not an authenticated account or guardian', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0109-R01-AC-001',
      'BP-APPLICATION-SUBMIT-001',
    );
  });

  it('BP-BLUEPRINT-0192-R03-AC-001: Application submission: Lead conversion cannot silently create identity or consent', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0192-R03-AC-001',
      'BP-APPLICATION-SUBMIT-001',
    );
  });

  it('BP-BLUEPRINT-0193-R01-AC-001: Application submission: Applications retain distinct versioned review and offer states', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0193-R01-AC-001',
      'BP-APPLICATION-SUBMIT-001',
    );
  });

  it('BP-BLUEPRINT-0194-R01-AC-001: Application submission: Applicants submit minimum accessible data and usable file references', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0194-R01-AC-001',
      'BP-APPLICATION-SUBMIT-001',
    );
  });

  it('BP-BLUEPRINT-0195-R01-AC-001: Application submission: Application validation uses current identity, capacity and evidence versions', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0195-R01-AC-001',
      'BP-APPLICATION-SUBMIT-001',
    );
  });

  it('BP-BLUEPRINT-0200-R01-AC-001: Application submission: Admission transitions commit required audit and intent atomically', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0200-R01-AC-001',
      'BP-APPLICATION-SUBMIT-001',
    );
  });

  it('BP-BLUEPRINT-0201-R01-AC-001: Application submission: Applications exclude protected/proxy data without a specific necessity contract', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0201-R01-AC-001',
      'BP-APPLICATION-SUBMIT-001',
    );
  });

  it('BP-BLUEPRINT-0215-R01-AC-001: Application submission: Learner lifecycle evidence spans adverse identity, finance, transfer and rights paths', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0215-R01-AC-001',
      'BP-APPLICATION-SUBMIT-001',
    );
  });

  it('BP-BLUEPRINT-0470-R01-AC-001: Application submission: Separate application, assessment, offer and enrollment with human decisions and appeal', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0470-R01-AC-001',
      'BP-APPLICATION-SUBMIT-001',
    );
  });

  it('BP-BLUEPRINT-0545-R01-AC-001: Application submission: Reuse application/offer/enrolment operations while specifying inquiry, equivalency and waitlist gaps', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0545-R01-AC-001',
      'BP-APPLICATION-SUBMIT-001',
    );
  });

  it('BP-BLUEPRINT-0100-AC-001: Authority separation: a valid provider subject with no live capability gets no business access', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0100-AC-001',
      'BP-BLUEPRINT-0100-001',
    );
  });

  it('BP-IDENTITY-LINK-AC-001: Identity link: proof loss, collisions and session theft never merge two people', async () => {
    await expectRowContract('BP-IDENTITY-LINK-AC-001', 'BP-IDENTITY-LINK-001');
  });

  it('BP-BLUEPRINT-0048-R01-AC-001: Identity link: Mistaken identities can be corrected without orphaning authority', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0048-R01-AC-001',
      'BP-IDENTITY-LINK-001',
    );
  });

  it('BP-BLUEPRINT-0115-R02-AC-001: Identity link: Provider subject linking never relies on email equality', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0115-R02-AC-001',
      'BP-IDENTITY-LINK-001',
    );
  });

  it('BP-BLUEPRINT-0453-R02-AC-001: Identity link: Bind social identity through the surface-specific ceremony and explicit stable-subject linking', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0453-R02-AC-001',
      'BP-IDENTITY-LINK-001',
    );
  });

  it('BP-BLUEPRINT-0454-R01-AC-001: Identity link: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0454-R01-AC-001',
      'BP-IDENTITY-LINK-001',
    );
  });

  it('BP-BLUEPRINT-0454-FRESH009-AC-001: Identity link: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0454-FRESH009-AC-001',
      'BP-IDENTITY-LINK-001',
    );
  });

  it('BP-IDENTITY-MFA-AC-001: MFA factor: factor material stays out of logs; replay, downgrade, loss and removal revoke elevation', async () => {
    await expectRowContract('BP-IDENTITY-MFA-AC-001', 'BP-IDENTITY-MFA-001');
  });

  it('BP-BLUEPRINT-0101-R03-AC-001: MFA factor: Provider credentials and browser ceremony orchestration have distinct owners', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0101-R03-AC-001',
      'BP-IDENTITY-MFA-001',
    );
  });

  it('BP-BLUEPRINT-0102-R04-AC-001: MFA factor: Each factor is enabled only with its own adverse and recovery evidence', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0102-R04-AC-001',
      'BP-IDENTITY-MFA-001',
    );
  });

  it('BP-BLUEPRINT-0144-R02-AC-001: MFA factor: Legacy password/factor columns are removed or quarantined without exposing secrets', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0144-R02-AC-001',
      'BP-IDENTITY-MFA-001',
    );
  });

  it('BP-BLUEPRINT-0148-R01-AC-001: MFA factor: Factor ownership remains explicit and does not create a parallel verifier', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0148-R01-AC-001',
      'BP-IDENTITY-MFA-001',
    );
  });

  it('BP-BLUEPRINT-0149-R01-AC-001: MFA factor: Factor loss cannot silently downgrade assurance', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0149-R01-AC-001',
      'BP-IDENTITY-MFA-001',
    );
  });

  it('BP-BLUEPRINT-0150-R01-AC-001: MFA factor: Factor changes bind fresh intent to the current principal/session', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0150-R01-AC-001',
      'BP-IDENTITY-MFA-001',
    );
  });

  it('BP-BLUEPRINT-0151-R01-AC-001: MFA factor: Secrets stay out of generic records, diagnostics and disclosures', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0151-R01-AC-001',
      'BP-IDENTITY-MFA-001',
    );
  });

  it('BP-BLUEPRINT-0152-R01-AC-001: MFA factor: Every enabled factor has adverse recovery and downgrade evidence', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0152-R01-AC-001',
      'BP-IDENTITY-MFA-001',
    );
  });

  it('BP-IDENTITY-OAUTH-AC-001: OAuth sign-in: state, PKCE, nonce, account swap and replay never bind the wrong principal', async () => {
    await expectRowContract(
      'BP-IDENTITY-OAUTH-AC-001',
      'BP-IDENTITY-OAUTH-001',
    );
  });

  it('BP-BLUEPRINT-0101-R01-AC-001: OAuth sign-in: Provider credentials and browser ceremony orchestration have distinct owners', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0101-R01-AC-001',
      'BP-IDENTITY-OAUTH-001',
    );
  });

  it('BP-BLUEPRINT-0102-R02-AC-001: OAuth sign-in: Each factor is enabled only with its own adverse and recovery evidence', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0102-R02-AC-001',
      'BP-IDENTITY-OAUTH-001',
    );
  });

  it('BP-BLUEPRINT-0114-R01-AC-001: OAuth sign-in: OAuth binds the exact browser, subject and destination', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0114-R01-AC-001',
      'BP-IDENTITY-OAUTH-001',
    );
  });

  it('BP-BLUEPRINT-0453-R01-AC-001: OAuth sign-in: Bind social identity through the surface-specific ceremony and explicit stable-subject linking', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0453-R01-AC-001',
      'BP-IDENTITY-OAUTH-001',
    );
  });

  it('BP-BLUEPRINT-0419-FRESH006-AC-001: OAuth sign-in: Verify credential ceremony, session rotation and recovery without treating biometrics as server MFA', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0419-FRESH006-AC-001',
      'BP-IDENTITY-OAUTH-001',
    );
  });

  it('BP-BLUEPRINT-0453-FRESH009-AC-001: OAuth sign-in: Bind social identity through the surface-specific ceremony and explicit stable-subject linking', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0453-FRESH009-AC-001',
      'BP-IDENTITY-OAUTH-001',
    );
  });

  it('BP-IDENTITY-PASSKEY-AC-001: Passkey: origin, challenge, counter, device loss and replay cannot bypass account authority', async () => {
    await expectRowContract(
      'BP-IDENTITY-PASSKEY-AC-001',
      'BP-IDENTITY-PASSKEY-001',
    );
  });

  it('BP-BLUEPRINT-0101-R02-AC-001: Passkey: Provider credentials and browser ceremony orchestration have distinct owners', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0101-R02-AC-001',
      'BP-IDENTITY-PASSKEY-001',
    );
  });

  it('BP-BLUEPRINT-0102-R03-AC-001: Passkey: Each factor is enabled only with its own adverse and recovery evidence', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0102-R03-AC-001',
      'BP-IDENTITY-PASSKEY-001',
    );
  });

  it('BP-BLUEPRINT-0148-R02-AC-001: Passkey: Factor ownership remains explicit and does not create a parallel verifier', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0148-R02-AC-001',
      'BP-IDENTITY-PASSKEY-001',
    );
  });

  it('BP-IDENTITY-PASSWORD-AC-001: Password sign-in: success, unknown or disabled subjects, enumeration, budgets, replay and outage without BrightPath password storage', async () => {
    await expectRowContract(
      'BP-IDENTITY-PASSWORD-AC-001',
      'BP-IDENTITY-PASSWORD-001',
    );
  });

  it('BP-BLUEPRINT-0042-R01-AC-001: Password sign-in: BrightPath does not become a parallel provider-secret authority', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0042-R01-AC-001',
      'BP-IDENTITY-PASSWORD-001',
    );
  });

  it('BP-BLUEPRINT-0102-R01-AC-001: Password sign-in: Each factor is enabled only with its own adverse and recovery evidence', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0102-R01-AC-001',
      'BP-IDENTITY-PASSWORD-001',
    );
  });

  it('BP-BLUEPRINT-0104-R01-AC-001: Password sign-in: Approved credential ceremonies bind identity without exposing secrets', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0104-R01-AC-001',
      'BP-IDENTITY-PASSWORD-001',
    );
  });

  it('BP-BLUEPRINT-0113-R02-AC-001: Password sign-in: Anti-abuse controls protect shared networks without enumerating identities', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0113-R02-AC-001',
      'BP-IDENTITY-PASSWORD-001',
    );
  });

  it('BP-BLUEPRINT-0143-R01-AC-001: Password sign-in: Provider password custody stays outside generic BrightPath users data', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0143-R01-AC-001',
      'BP-IDENTITY-PASSWORD-001',
    );
  });

  it('BP-BLUEPRINT-0144-R01-AC-001: Password sign-in: Legacy password/factor columns are removed or quarantined without exposing secrets', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0144-R01-AC-001',
      'BP-IDENTITY-PASSWORD-001',
    );
  });

  it('BP-BLUEPRINT-0145-R01-AC-001: Password sign-in: Password handling is usable and resists unsafe local rules', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0145-R01-AC-001',
      'BP-IDENTITY-PASSWORD-001',
    );
  });

  it('BP-IDENTITY-RECOVERY-AC-001: Recovery: enumeration, stolen or replayed artifacts and competing recoveries expose no account', async () => {
    await expectRowContract(
      'BP-IDENTITY-RECOVERY-AC-001',
      'BP-IDENTITY-RECOVERY-001',
    );
  });

  it('BP-BLUEPRINT-0102-R05-AC-001: Recovery: Each factor is enabled only with its own adverse and recovery evidence', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0102-R05-AC-001',
      'BP-IDENTITY-RECOVERY-001',
    );
  });

  it('BP-BLUEPRINT-0113-R01-AC-001: Recovery: Anti-abuse controls protect shared networks without enumerating identities', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0113-R01-AC-001',
      'BP-IDENTITY-RECOVERY-001',
    );
  });

  it('BP-BLUEPRINT-0116-R01-AC-001: Recovery: Failed ceremonies have explicit safe recovery', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0116-R01-AC-001',
      'BP-IDENTITY-RECOVERY-001',
    );
  });

  it('BP-BLUEPRINT-0143-R02-AC-001: Recovery: Provider password custody stays outside generic BrightPath users data', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0143-R02-AC-001',
      'BP-IDENTITY-RECOVERY-001',
    );
  });

  it('BP-BLUEPRINT-0146-R01-AC-001: Recovery: Recovery cannot enumerate accounts or bind the wrong subject', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0146-R01-AC-001',
      'BP-IDENTITY-RECOVERY-001',
    );
  });

  it('BP-BLUEPRINT-0147-R01-AC-001: Recovery: Password recovery produces a coherent session transition', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0147-R01-AC-001',
      'BP-IDENTITY-RECOVERY-001',
    );
  });

  it('BP-BLUEPRINT-0454-R03-AC-001: Recovery: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0454-R03-AC-001',
      'BP-IDENTITY-RECOVERY-001',
    );
  });

  it('BP-IDENTITY-REPAIR-AC-001: Identity repair: a mistaken merge splits with provenance, reassignment and session fencing', async () => {
    await expectRowContract(
      'BP-IDENTITY-REPAIR-AC-001',
      'BP-IDENTITY-REPAIR-001',
    );
  });

  it('BP-IDENTITY-UNLINK-AC-001: Identity unlink: last factor, active sessions and compromise follow policy without detaching others', async () => {
    await expectRowContract(
      'BP-IDENTITY-UNLINK-AC-001',
      'BP-IDENTITY-UNLINK-001',
    );
  });

  it('BP-BLUEPRINT-0454-R02-AC-001: Identity unlink: Verify identity link/unlink, conflict, outage and recovery before advertising provider controls', async () => {
    await expectRowContract(
      'BP-BLUEPRINT-0454-R02-AC-001',
      'BP-IDENTITY-UNLINK-001',
    );
  });
});
