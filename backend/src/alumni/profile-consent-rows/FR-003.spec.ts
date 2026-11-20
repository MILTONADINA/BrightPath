/** BPB-ALUMNI-PROFILE-CONSENT (feature 50) row behaviour spec: FR-003. */
import {
  buildConsentWorld,
  ROW_WINDOW,
} from '../alumni-consent-fake.spec-helper';
import { putPurposeGrant } from '../alumni-purpose-grants.helper';
import { putFieldVisibility } from '../alumni-field-visibility.helper';
import { isConsentSource } from '../../common/graph-alumni-profile-consent-policy-helper';

describe('BP-BLUEPRINT-0685-001 FR-003 an institution objective is not consent', () => {
  it('BP-BLUEPRINT-0685-001 FR-003 an institutional objective and a staff action are not consent sources', () => {
    for (const objective of ['events', 'giving', 'mentoring', 'networking']) {
      expect(
        isConsentSource({ kind: 'INSTITUTION_OBJECTIVE', objective }),
      ).toBe(false);
    }
    expect(isConsentSource({ kind: 'STAFF_ACTION', actorUserId: 'u' })).toBe(
      false,
    );
  });

  it('BP-BLUEPRINT-0685-001 FR-003 staff acting on an objective cannot grant a purpose or a field', async () => {
    const { db, deps, staff } = await buildConsentWorld();
    await expect(
      putPurposeGrant(deps, staff, 'FUNDRAISING', {
        ...ROW_WINDOW,
        audience: 'STAFF',
        expected_version: 0,
        intent_id: 'objective',
      }),
    ).rejects.toMatchObject({ code: 'ALUMNI.CONSENT.REQUIRED' });
    await expect(
      putFieldVisibility(deps, staff, 'CITY', {
        ...ROW_WINDOW,
        purpose: 'DIRECTORY',
        audience: 'STAFF',
        expected_version: 0,
        intent_id: 'objective-city',
      }),
    ).rejects.toMatchObject({ code: 'ALUMNI.CONSENT.REQUIRED' });
    expect(db.alumni_purpose_grants.rows).toHaveLength(0);
    expect(db.alumni_field_visibility_grants.rows).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0685-001 FR-003 without an independent grant contact and location stay unpublished', async () => {
    const { read } = await buildConsentWorld();
    const out = await read();
    for (const key of [
      'current_city',
      'current_country',
      'current_email',
      'current_phone',
    ]) {
      expect(out).not.toHaveProperty(key);
    }
  });
});
