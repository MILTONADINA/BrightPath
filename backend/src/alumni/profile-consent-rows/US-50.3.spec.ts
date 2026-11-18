/** BPB-ALUMNI-PROFILE-CONSENT (feature 50) row behaviour spec: US-50.3. */
import { buildConsentWorld } from '../alumni-consent-fake.spec-helper';
import { putContactPoint } from '../alumni-contact-points.helper';
import { putExternalLink, putFreeText } from '../alumni-profile-fields.helper';

describe('US-50.3 contact points, external profiles and free text are separately authorized', () => {
  it('US-50.3 a verified-partition contact, a refused link and hostile text never reach the directory', async () => {
    const { db, deps, subject, read, grantField } = await buildConsentWorld();
    await putContactPoint(deps, subject, 'EMAIL', {
      value: 'ama.new@example.com',
      purpose: 'MENTORSHIP',
      intent_id: 'c',
      expected_version: 0,
    });
    await expect(
      putExternalLink(deps, subject, {
        destination_class: 'LINKEDIN',
        url: 'https://phish.example/in/ama',
        intent_id: 'l',
        expected_version: 0,
      }),
    ).rejects.toMatchObject({ code: 'ALUMNI.LINK.NOT_ALLOWED' });
    await expect(
      putFreeText(deps, subject, 'BIO', {
        body: '<img src=x onerror=alert(1)>',
        intent_id: 'b',
        expected_version: 0,
      }),
    ).rejects.toMatchObject({ code: 'ALUMNI.FREE_TEXT.INVALID' });
    for (const f of ['CITY', 'COUNTRY', 'EXTERNAL_LINK', 'BIOGRAPHY'])
      await grantField(f);
    const text = JSON.stringify(await read());
    expect(text).not.toContain('ama.new@example.com');
    expect(text).not.toContain('phish.example');
    expect(text).not.toContain('<img');
    expect(db.alumni_external_profiles.rows).toHaveLength(0);
  });
});
