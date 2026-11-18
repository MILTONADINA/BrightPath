/** BPB-ALUMNI-PROFILE-CONSENT (feature 50) row behaviour spec: US-50.2. */
import {
  buildConsentWorld,
  ROW_WINDOW,
} from '../alumni-consent-fake.spec-helper';
import {
  readDirectoryStatus,
  transitionDirectory,
} from '../alumni-directory-state.helper';

describe('US-50.2 private by default, published by explicit versioned grant', () => {
  it('US-50.2 create private, grant industry only, publish, suspend, correct and withdraw', async () => {
    const { db, deps, subject, staff, read, grantField } =
      await buildConsentWorld();
    expect((await readDirectoryStatus(deps, subject)).discoverable).toBe(false);

    await grantField('INDUSTRY');
    const out = await read();
    expect(out.alumni_employment).toEqual([
      { industry: 'Tech', is_current: true },
    ]);
    for (const key of [
      'current_city',
      'current_country',
      'biography',
      'current_email',
    ]) {
      expect(out).not.toHaveProperty(key);
    }

    await transitionDirectory(deps, subject, 'PUBLISHED', {
      intent_id: 'p',
      expected_version: 0,
      expected_grant_version: 0,
      grant: { audience: 'SAME_SCHOOL_ALUMNI', ...ROW_WINDOW },
    });
    expect((await readDirectoryStatus(deps, subject)).discoverable).toBe(true);
    await transitionDirectory(deps, staff, 'SUSPENDED', {
      intent_id: 's',
      expected_version: 1,
    });
    expect((await readDirectoryStatus(deps, subject)).discoverable).toBe(false);
    await transitionDirectory(deps, staff, 'CORRECTED', {
      intent_id: 'c',
      expected_version: 2,
    });
    await transitionDirectory(deps, subject, 'WITHDRAWN', {
      intent_id: 'w',
      expected_version: 3,
    });
    expect((await readDirectoryStatus(deps, subject)).discoverable).toBe(false);
    expect(
      db.alumni_directory_states.rows.every(
        (r) => r.authority && r.effective_at,
      ),
    ).toBe(true);
  });
});
