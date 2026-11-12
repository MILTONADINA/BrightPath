/** BPB-ALUMNI-PROFILE-CONSENT (feature 50) row behaviour spec: US-50.4. */
import {
  ALUMNUS,
  buildConsentWorld,
  ROW_NOW,
  ROW_WINDOW,
  SCHOOL,
  TENANT,
} from '../alumni-consent-fake.spec-helper';
import {
  filterAuthorizedAlumni,
  isPurposeAuthorized,
  putPurposeGrant,
  revokePurposeGrant,
} from '../alumni-purpose-grants.helper';
import { readDirectoryStatus } from '../alumni-directory-state.helper';
import { ALUMNI_PURPOSES } from '../../common/graph-alumni-profile-consent-policy-helper';

describe('US-50.4 mentorship, recruitment, research and fundraising grants are independent', () => {
  it('US-50.4 a donation grants nothing; revoking one grant is not restored by the donation or another grant', async () => {
    const { db, deps, subject } = await buildConsentWorld();
    db.alumni_contributions.rows.push({
      id: 'gift',
      tenant_id: TENANT,
      alumni_id: ALUMNUS,
    });
    const scope = { tenantId: TENANT, organizationId: SCHOOL };
    expect(
      await filterAuthorizedAlumni(
        deps,
        scope,
        [ALUMNUS],
        'FUNDRAISING',
        'STAFF',
        ROW_NOW,
      ),
    ).toEqual([]);
    expect((await readDirectoryStatus(deps, subject)).discoverable).toBe(false);

    for (const purpose of ALUMNI_PURPOSES) {
      await putPurposeGrant(deps, subject, purpose, {
        ...ROW_WINDOW,
        audience: 'STAFF',
        expected_version: 0,
        intent_id: `g-${purpose}`,
      });
    }
    await revokePurposeGrant(deps, subject, 'FUNDRAISING', {
      expected_version: 1,
      intent_id: 'rv',
    });
    expect(
      await isPurposeAuthorized(deps, subject, 'FUNDRAISING', 'STAFF', ROW_NOW),
    ).toBe(false);
    for (const purpose of ['MENTORSHIP', 'RECRUITMENT', 'RESEARCH'] as const) {
      expect(
        await isPurposeAuthorized(deps, subject, purpose, 'STAFF', ROW_NOW),
      ).toBe(true);
    }
    expect(
      await filterAuthorizedAlumni(
        deps,
        scope,
        [ALUMNUS],
        'FUNDRAISING',
        'STAFF',
        ROW_NOW,
      ),
    ).toEqual([]);
  });
});
