/** BPB-ALUMNI-PROFILE-CONSENT (feature 50) row behaviour spec: FR-011. */
import {
  buildConsentWorld,
  ROW_NOW,
  ROW_WINDOW,
} from '../alumni-consent-fake.spec-helper';
import {
  readDirectoryStatus,
  transitionDirectory,
} from '../alumni-directory-state.helper';
import { revokePurposeGrant } from '../alumni-purpose-grants.helper';

const publish = (intent: string, expected = 0, grant = 0) => ({
  intent_id: intent,
  expected_version: expected,
  expected_grant_version: grant,
  grant: { audience: 'SAME_SCHOOL_ALUMNI' as const, ...ROW_WINDOW },
});

describe('BP-BLUEPRINT-0691-001 FR-011 private by default; every directory transition is versioned', () => {
  it('BP-BLUEPRINT-0691-001 FR-011 a new profile is private and not discoverable', async () => {
    const { deps, subject } = await buildConsentWorld();
    expect(await readDirectoryStatus(deps, subject)).toEqual({
      state: 'PRIVATE',
      version: 0,
      discoverable: false,
    });
  });

  it('BP-BLUEPRINT-0691-001 FR-011 staff cannot publish; only the subject can, under an explicit grant', async () => {
    const { deps, staff, subject } = await buildConsentWorld();
    await expect(
      transitionDirectory(deps, staff, 'PUBLISHED', publish('s')),
    ).rejects.toMatchObject({
      code: 'ALUMNI.DIRECTORY.TRANSITION_INVALID',
    });
    await expect(
      transitionDirectory(deps, subject, 'PUBLISHED', {
        intent_id: 'n',
        expected_version: 0,
      }),
    ).rejects.toMatchObject({ code: 'ALUMNI.CONSENT.REQUIRED' });
    const row = await transitionDirectory(
      deps,
      subject,
      'PUBLISHED',
      publish('p'),
    );
    expect(row).toMatchObject({
      version: 1,
      state: 'PUBLISHED',
      actor_kind: 'SUBJECT',
      authority: 'subject_grant',
      grant_version: 1,
    });
    expect((row as { effective_at: Date }).effective_at).toEqual(ROW_NOW);
    expect((await readDirectoryStatus(deps, subject)).discoverable).toBe(true);
  });

  it('BP-BLUEPRINT-0691-001 FR-011 a removed grant leaves a stale publication undiscoverable', async () => {
    const { deps, subject } = await buildConsentWorld();
    await transitionDirectory(deps, subject, 'PUBLISHED', publish('p'));
    await revokePurposeGrant(deps, subject, 'DIRECTORY' as never, {
      expected_version: 1,
      intent_id: 'rv',
    });
    expect(await readDirectoryStatus(deps, subject)).toMatchObject({
      state: 'PUBLISHED',
      discoverable: false,
    });
  });

  it('BP-BLUEPRINT-0691-001 FR-011 published, suspended, corrected and withdrawn are attributable versions', async () => {
    const { db, deps, subject, staff } = await buildConsentWorld();
    await transitionDirectory(deps, subject, 'PUBLISHED', publish('p'));
    await transitionDirectory(deps, staff, 'SUSPENDED', {
      intent_id: 's',
      expected_version: 1,
    });
    await transitionDirectory(deps, staff, 'CORRECTED', {
      intent_id: 'c',
      expected_version: 2,
    });
    await transitionDirectory(deps, subject, 'WITHDRAWN', {
      intent_id: 'w',
      expected_version: 3,
    });
    expect(
      db.alumni_directory_states.rows.map((r) => [
        r.version,
        r.state,
        r.actor_kind,
      ]),
    ).toEqual([
      [1, 'PUBLISHED', 'SUBJECT'],
      [2, 'SUSPENDED', 'STAFF'],
      [3, 'CORRECTED', 'STAFF'],
      [4, 'WITHDRAWN', 'SUBJECT'],
    ]);
    expect((await readDirectoryStatus(deps, subject)).discoverable).toBe(false);
  });

  it('BP-BLUEPRINT-0691-001 FR-011 staff may mark a private profile eligible without exposing it', async () => {
    const { deps, staff, subject } = await buildConsentWorld();
    await transitionDirectory(deps, staff, 'ELIGIBLE', {
      intent_id: 'e',
      expected_version: 0,
    });
    expect(await readDirectoryStatus(deps, subject)).toMatchObject({
      state: 'ELIGIBLE',
      discoverable: false,
    });
  });
});
