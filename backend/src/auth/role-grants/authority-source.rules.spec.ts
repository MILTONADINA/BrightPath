import {
  nominationRefusal,
  ownerRefusal,
  STEP_UP_MAX_AGE_MS,
} from './authority-source.rules.helper';
import {
  operatorEntryRefusal,
  verifyOperatorRoster,
} from './authority-operator-roster.helper';
import type { OperatorRoster } from './authority-source.ports';

/** Signature and entry rules together, without the order mark (FR-053). */
function operatorRosterRefusal(
  roster: OperatorRoster | null,
  personId: string,
  capability: string,
  now: Date,
) {
  const verified = verifyOperatorRoster(roster, now);
  return verified
    ? operatorEntryRefusal(verified, personId, capability, now)
    : 'OPERATOR_ROSTER_UNVERIFIED';
}
import {
  NoOperatorRoster,
  NoSchoolNominations,
  NoTenantOwnerRecords,
  NoTenantOwnerStepUp,
} from './authority-source.ports';
import {
  INSTALLED_TARGET,
  NOW,
  nomination,
  ownerRecord,
  rosterFixture,
  stepUp,
} from './authority-source.spec-helper';

/** Feature 30 FR-041..FR-043, FR-046: the three holder-class rules. */
const NAMED = {
  tenantId: 't1',
  schoolId: 's1',
  family: 'research.ethics.approve',
  personId: 'p1',
  now: NOW,
};
const later = (ms: number) => new Date(NOW.getTime() + ms);

describe('AS-AC2 school-named holder (FR-041)', () => {
  it('admits a live nomination made by another person of the school', () => {
    expect(nominationRefusal([nomination()], NAMED)).toBeNull();
  });

  it.each([
    ['self-naming', { namedBy: 'p1' }, 'SELF_NAMED'],
    [
      'a namer of another school',
      { namerSchoolId: 's2' },
      'NAMER_OUTSIDE_SCHOOL',
    ],
    ['an expired window', { effectiveTo: NOW }, 'NOMINATION_NOT_CURRENT'],
    ['a future window', { effectiveFrom: later(1) }, 'NOMINATION_NOT_CURRENT'],
    [
      'an unreadable start',
      { effectiveFrom: new Date('x') },
      'NOMINATION_NOT_CURRENT',
    ],
    ['revocation', { revokedAt: later(-1) }, 'NOMINATION_REVOKED'],
    ['a sibling school', { schoolId: 's2' }, 'NOT_NAMED'],
    ['another tenant', { tenantId: 't2' }, 'NOT_NAMED'],
    ['another family', { family: 'research.result.issue' }, 'NOT_NAMED'],
    ['another person', { personId: 'p3' }, 'NOT_NAMED'],
  ])('refuses %s', (_name, change, reason) => {
    expect(nominationRefusal([nomination(change)], NAMED)).toBe(reason);
  });

  it('a revoked nomination does not hide a later live one', () => {
    expect(
      nominationRefusal(
        [nomination({ revokedAt: later(-1) }), nomination()],
        NAMED,
      ),
    ).toBeNull();
  });
});

describe('AS-AC3 tenant owner (FR-042)', () => {
  const OWNED = {
    tenantId: 't1',
    personId: 'p1',
    capability: 'school.create',
    now: NOW,
  };

  it('admits the recorded owner with a fresh second factor', () => {
    expect(ownerRefusal(ownerRecord(), stepUp(), OWNED)).toBeNull();
  });

  it.each([
    ['no record', null],
    ['another person as owner', ownerRecord({ ownerPersonId: 'p9' })],
    ["another tenant's record", ownerRecord({ tenantId: 't2' })],
    ['an ended record', ownerRecord({ endedAt: NOW })],
    ['a record not yet effective', ownerRecord({ recordedAt: later(1) })],
  ])('refuses %s', (_name, record) => {
    expect(ownerRefusal(record, stepUp(), OWNED)).toBe('NOT_TENANT_OWNER');
  });

  it.each([
    ['no step-up', null],
    ['an expired step-up', stepUp({ expiresAt: NOW })],
    [
      'a step-up older than the window',
      stepUp({ verifiedAt: later(-STEP_UP_MAX_AGE_MS - 1) }),
    ],
    ['a step-up from the future', stepUp({ verifiedAt: later(1) })],
    ["another person's step-up", stepUp({ personId: 'p9' })],
    ["another tenant's step-up", stepUp({ tenantId: 't2' })],
    [
      'a step-up for another capability',
      stepUp({ capability: 'school.archive' }),
    ],
    ['a password-only step-up', stepUp({ factor: 'PASSWORD' })],
  ])('refuses %s', (_name, proof) => {
    expect(ownerRefusal(ownerRecord(), proof, OWNED)).toBe('STEP_UP_REQUIRED');
  });
});

describe('AS-AC4 platform operator roster (FR-043)', () => {
  const ASK = ['op-1', 'release.manifest.admit', NOW] as const;
  const fixture = rosterFixture();

  it('admits a person a verified roster names for the capability', () => {
    expect(operatorRosterRefusal(fixture.current(), ...ASK)).toBeNull();
  });

  it('refuses with no roster', () => {
    expect(operatorRosterRefusal(null, ...ASK)).toBe(
      'OPERATOR_ROSTER_UNVERIFIED',
    );
  });

  it('refuses a record altered after signing', () => {
    const current = fixture.current();
    const altered = current.record.replace('"op-1"', '"op-2"');
    expect(
      operatorRosterRefusal(
        { ...current, record: altered },
        'op-2',
        'release.manifest.admit',
        NOW,
      ),
    ).toBe('OPERATOR_ROSTER_UNVERIFIED');
  });

  it.each([
    ['a signer outside the anchors', { foreignSigner: true }],
    ['a revoked anchor key', { keyRevoked: true }],
    ['a key without the owner-approver role', { keyRole: 'PROFILE_SIGNER' }],
    ['no signature', { unsigned: true }],
    ['an expired roster', { expiresAt: NOW }],
    ['a roster not yet issued', { issuedAt: later(1) }],
    ['an unknown entry field', { entry: { extra: true } }],
  ])('refuses %s', (_name, options) => {
    expect(
      operatorRosterRefusal(rosterFixture(options).current(), ...ASK),
    ).toBe('OPERATOR_ROSTER_UNVERIFIED');
  });

  it.each([
    ['a revoked entry', { revoked: true }, 'ROSTER_ENTRY_REVOKED'],
    [
      'an expired entry',
      { expires_at: NOW.toISOString() },
      'ROSTER_ENTRY_NOT_CURRENT',
    ],
    [
      'a future entry',
      { effective_from: later(1).toISOString() },
      'ROSTER_ENTRY_NOT_CURRENT',
    ],
    [
      'an entry naming other capabilities',
      { capabilities: ['saas.suspend'] },
      'NOT_ON_ROSTER',
    ],
    ['an entry for another person', { person_id: 'op-9' }, 'NOT_ON_ROSTER'],
  ])('refuses %s', (_name, entry, reason) => {
    expect(
      operatorRosterRefusal(rosterFixture({ entry }).current(), ...ASK),
    ).toBe(reason);
  });
});

describe('AS-R4-AC6 roster deployment target (FR-065)', () => {
  const ASK = ['op-1', 'release.manifest.admit', NOW] as const;
  const staging = { ...INSTALLED_TARGET, environment: 'staging' };

  it('admits a roster that names the installed target', () => {
    const current = rosterFixture({ target: { ...INSTALLED_TARGET } });
    expect(operatorRosterRefusal(current.current(), ...ASK)).toBeNull();
  });

  it.each([
    ['another environment', { target: staging }],
    [
      'another instance',
      { target: { ...INSTALLED_TARGET, instance_id: 'instance-2' } },
    ],
    [
      'another kind of target',
      {
        target: {
          kind: 'VERCEL',
          project_id: 'instance-1',
          environment: 'production',
        },
      },
    ],
    [
      'a target with an extra field',
      { target: { ...INSTALLED_TARGET, note: 'x' } },
    ],
    ['a null target', { target: null }],
    ['no target', { target: undefined }],
    [
      'a policy naming two targets',
      { installed: [INSTALLED_TARGET, staging] },
    ],
    ['a policy naming no target', { installed: [] }],
  ])('refuses %s', (_name, options) => {
    expect(
      operatorRosterRefusal(rosterFixture(options).current(), ...ASK),
    ).toBe('OPERATOR_ROSTER_UNVERIFIED');
  });
});

describe('AS-R4-AC6 malformed nomination (FR-066)', () => {
  it.each([
    ['missing', undefined],
    ['null', null],
    ['empty', ''],
    ['blank', '  '],
    ['a number', 7],
    ['an object', { id: 'p2' }],
  ])('refuses a namer that is %s', (_name, namedBy) => {
    const malformed = Object.assign(nomination(), { namedBy });
    expect(nominationRefusal([malformed], NAMED)).toBe('NAMER_UNKNOWN');
  });
});

describe('AS-AC4 an unreadable roster', () => {
  const ask = (record: string) =>
    operatorRosterRefusal(
      { ...rosterFixture().current(), record },
      'op-1',
      'release.manifest.admit',
      NOW,
    );

  it('refuses bytes that are not an envelope', () => {
    expect(ask('not json')).toBe('OPERATOR_ROSTER_UNVERIFIED');
  });

  it('refuses a signed roster whose entry is not an object', () => {
    const current = rosterFixture({ rawEntries: [null] }).current();
    expect(
      operatorRosterRefusal(current, 'op-1', 'release.manifest.admit', NOW),
    ).toBe('OPERATOR_ROSTER_UNVERIFIED');
  });
});

describe('FR-046 the shipped ports answer nothing', () => {
  it('each default refuses', async () => {
    await expect(new NoSchoolNominations().nominationsFor()).resolves.toEqual(
      [],
    );
    await expect(new NoTenantOwnerRecords().ownerOf()).resolves.toBeNull();
    await expect(new NoTenantOwnerStepUp().latestStepUp()).resolves.toBeNull();
    await expect(new NoOperatorRoster().current()).resolves.toBeNull();
  });
});
