import {
  ALUMNUS,
  makeFakePrisma,
  seedAlumnus,
  TENANT,
  USER,
} from './alumni-consent-fake.spec-helper';
import {
  resolveStaffCtx,
  resolveSubjectCtx,
} from './alumni-consent-context.helper';
import {
  readDirectoryStatus,
  transitionDirectory,
} from './alumni-directory-state.helper';
import { revokePurposeGrant } from './alumni-purpose-grants.helper';

const NOW = new Date('2026-11-10T12:00:00Z');
const GRANT = {
  audience: 'SAME_SCHOOL_ALUMNI' as const,
  window_start: new Date('2026-11-01T00:00:00Z'),
  window_end: new Date('2027-11-01T00:00:00Z'),
};

async function setup(now = NOW) {
  const db = makeFakePrisma();
  const deps = seedAlumnus(db, now);
  const subject = await resolveSubjectCtx(deps, TENANT, USER);
  const staff = await resolveStaffCtx(deps, TENANT, ALUMNUS, USER, {
    tenantWide: true,
    organizationIds: [],
  });
  return { db, deps, subject, staff };
}

describe('FR-011 / US-50.2 private by default and versioned directory transitions', () => {
  it('FR-011 a new profile is private and not discoverable', async () => {
    const { deps, subject } = await setup();
    expect(await readDirectoryStatus(deps, subject)).toEqual({
      state: 'PRIVATE',
      version: 0,
      discoverable: false,
    });
  });

  it('FR-011 staff marking eligible keeps the profile private', async () => {
    const { deps, staff } = await setup();
    await transitionDirectory(deps, staff, 'ELIGIBLE', {
      intent_id: 'e',
      expected_version: 0,
    });
    expect(await readDirectoryStatus(deps, staff)).toMatchObject({
      state: 'ELIGIBLE',
      discoverable: false,
    });
  });

  it('FR-011 staff cannot publish on the alumnus behalf', async () => {
    const { db, deps, staff } = await setup();
    await expect(
      transitionDirectory(deps, staff, 'PUBLISHED', {
        intent_id: 'p',
        expected_version: 0,
        grant: GRANT,
      }),
    ).rejects.toMatchObject({
      response: { code: 'ALUMNI.DIRECTORY.TRANSITION_INVALID' },
    });
    expect(db.alumni_purpose_grants.rows).toHaveLength(0);
  });

  it('US-50.2 publish needs an explicit grant and records actor, authority and time', async () => {
    const { db, deps, subject } = await setup();
    await expect(
      transitionDirectory(deps, subject, 'PUBLISHED', {
        intent_id: 'no-grant',
        expected_version: 0,
      }),
    ).rejects.toMatchObject({ response: { code: 'ALUMNI.CONSENT.REQUIRED' } });
    await transitionDirectory(deps, subject, 'PUBLISHED', {
      intent_id: 'pub',
      expected_version: 0,
      grant: GRANT,
    });
    expect(db.alumni_directory_states.rows[0]).toMatchObject({
      state: 'PUBLISHED',
      version: 1,
      grant_version: 1,
      actor_kind: 'SUBJECT',
      actor_id: USER,
      authority: 'subject_grant',
      effective_at: NOW,
    });
    expect(await readDirectoryStatus(deps, subject)).toMatchObject({
      discoverable: true,
    });
  });

  it('US-50.2 publish, suspend, correct, withdraw each append one version', async () => {
    const { db, deps, subject, staff } = await setup();
    await transitionDirectory(deps, subject, 'PUBLISHED', {
      intent_id: '1',
      expected_version: 0,
      grant: GRANT,
    });
    await transitionDirectory(deps, staff, 'SUSPENDED', {
      intent_id: '2',
      expected_version: 1,
    });
    expect(await readDirectoryStatus(deps, subject)).toMatchObject({
      discoverable: false,
    });
    await transitionDirectory(deps, staff, 'CORRECTED', {
      intent_id: '3',
      expected_version: 2,
    });
    await transitionDirectory(deps, subject, 'WITHDRAWN', {
      intent_id: '4',
      expected_version: 3,
    });
    expect(db.alumni_directory_states.rows.map((r) => r.state)).toEqual([
      'PUBLISHED',
      'SUSPENDED',
      'CORRECTED',
      'WITHDRAWN',
    ]);
    // Withdrawal revoked the DIRECTORY grant as a new version.
    expect(db.alumni_purpose_grants.rows.map((r) => r.revoked_at)).toEqual([
      null,
      NOW,
    ]);
  });

  it('FR-011 a removed grant leaves a stale publication undiscoverable', async () => {
    const { deps, subject } = await setup();
    await transitionDirectory(deps, subject, 'PUBLISHED', {
      intent_id: 'pub',
      expected_version: 0,
      grant: GRANT,
    });
    await revokePurposeGrant(deps, subject, 'DIRECTORY', {
      expected_version: 1,
      intent_id: 'rv',
    });
    expect(await readDirectoryStatus(deps, subject)).toMatchObject({
      state: 'PUBLISHED',
      discoverable: false,
    });
  });

  it('FR-011 an expired publication grant exposes nothing', async () => {
    const { deps, subject } = await setup();
    await transitionDirectory(deps, subject, 'PUBLISHED', {
      intent_id: 'pub',
      expected_version: 0,
      grant: GRANT,
    });
    const later = { ...deps, now: () => new Date('2028-01-01T00:00:00Z') };
    expect(await readDirectoryStatus(later, subject)).toMatchObject({
      discoverable: false,
    });
  });

  it('FR-011 a stale expected version is refused', async () => {
    const { deps, staff } = await setup();
    await transitionDirectory(deps, staff, 'ELIGIBLE', {
      intent_id: 'e',
      expected_version: 0,
    });
    await expect(
      transitionDirectory(deps, staff, 'ELIGIBLE', {
        intent_id: 'e2',
        expected_version: 0,
      }),
    ).rejects.toMatchObject({
      response: { code: 'ALUMNI.GRANT.VERSION_CONFLICT' },
    });
  });
});
