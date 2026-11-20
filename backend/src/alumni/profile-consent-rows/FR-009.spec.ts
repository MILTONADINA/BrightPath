/** BPB-ALUMNI-PROFILE-CONSENT (feature 50) row behaviour spec: FR-009. */
import { buildConsentWorld } from '../alumni-consent-fake.spec-helper';
import { putExternalLink } from '../alumni-profile-fields.helper';

const LINK = 'https://www.linkedin.com/in/ama';

describe('BP-BLUEPRINT-0689-001 FR-009 external profile links are validated and audience bound', () => {
  it.each([
    ['javascript:alert(1)'],
    ['http://www.linkedin.com/in/ama'],
    ['https://evil.example/in/ama'],
    ['https://user:pw@www.linkedin.com/in/ama'],
  ])(
    'BP-BLUEPRINT-0689-001 FR-009 refuses %s with ALUMNI.LINK.NOT_ALLOWED and stores nothing',
    async (url) => {
      const { db, deps, subject } = await buildConsentWorld();
      await expect(
        putExternalLink(deps, subject, {
          destination_class: 'LINKEDIN',
          url,
          intent_id: 'l',
          expected_version: 0,
        }),
      ).rejects.toMatchObject({ code: 'ALUMNI.LINK.NOT_ALLOWED' });
      expect(db.alumni_external_profiles.rows).toHaveLength(0);
    },
  );

  it('BP-BLUEPRINT-0689-001 FR-009 an unapproved destination class is refused', async () => {
    const { deps, subject } = await buildConsentWorld();
    await expect(
      putExternalLink(deps, subject, {
        destination_class: 'TWITTER',
        url: 'https://x.com/ama',
        intent_id: 'l',
        expected_version: 0,
      }),
    ).rejects.toMatchObject({ code: 'ALUMNI.LINK.NOT_ALLOWED' });
  });

  it('BP-BLUEPRINT-0689-001 FR-009 a valid link is shown only to the audience it was granted to', async () => {
    const { deps, subject, read, grantField } = await buildConsentWorld();
    await putExternalLink(deps, subject, {
      destination_class: 'LINKEDIN',
      url: LINK,
      intent_id: 'l',
      expected_version: 0,
    });
    expect(await read()).not.toHaveProperty('external_profile');
    await grantField('EXTERNAL_LINK', 'STAFF');
    expect((await read('STAFF')).external_profile).toMatchObject({ url: LINK });
    expect(await read('SAME_SCHOOL_ALUMNI')).not.toHaveProperty(
      'external_profile',
    );
  });
});
