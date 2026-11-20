/** BPB-ALUMNI-PROFILE-CONSENT (feature 50) row behaviour spec: FR-012. */
import {
  buildConsentWorld,
  ROW_WINDOW,
} from '../alumni-consent-fake.spec-helper';
import {
  putFieldVisibility,
  revokeFieldVisibility,
} from '../alumni-field-visibility.helper';

describe('BP-BLUEPRINT-0692-001 FR-012 each discoverable field has its own audience, purpose and window', () => {
  it('BP-BLUEPRINT-0692-001 FR-012 an INDUSTRY grant alone leaves employer, location, contact and biography denied', async () => {
    const { read, grantField } = await buildConsentWorld();
    await grantField('INDUSTRY');
    const out = await read();
    const [job] = out.alumni_employment as Array<Record<string, unknown>>;
    expect(job).toEqual({ industry: 'Tech', is_current: true });
    for (const key of [
      'current_city',
      'current_country',
      'biography',
      'achievements',
      'external_profile',
      'current_email',
    ]) {
      expect(out).not.toHaveProperty(key);
    }
    expect(
      (out.disclosure as { granted_fields: string[] }).granted_fields,
    ).toEqual(['INDUSTRY']);
  });

  it('BP-BLUEPRINT-0692-001 FR-012 a grant for one audience does not disclose to another', async () => {
    const { read, grantField } = await buildConsentWorld();
    await grantField('CITY', 'SAME_SCHOOL_ALUMNI');
    expect(await read('STAFF')).not.toHaveProperty('current_city');
    expect((await read('SAME_SCHOOL_ALUMNI')).current_city).toBe('Kumasi');
  });

  it('BP-BLUEPRINT-0692-001 FR-012 a grant for another purpose does not disclose to the directory', async () => {
    const { deps, subject, read } = await buildConsentWorld();
    await putFieldVisibility(deps, subject, 'CITY', {
      ...ROW_WINDOW,
      purpose: 'MENTORSHIP',
      audience: 'STAFF',
      expected_version: 0,
      intent_id: 'm',
    });
    expect(await read()).not.toHaveProperty('current_city');
  });

  it('BP-BLUEPRINT-0692-001 FR-012 an expired or revoked field grant discloses nothing', async () => {
    const { deps, subject, read, grantField } = await buildConsentWorld();
    await grantField('COUNTRY');
    expect(
      await read('STAFF', new Date('2028-01-01T00:00:00Z')),
    ).not.toHaveProperty('current_country');
    await revokeFieldVisibility(deps, subject, 'COUNTRY', {
      purpose: 'DIRECTORY',
      audience: 'STAFF',
      expected_version: 1,
      intent_id: 'rv',
    });
    expect(await read()).not.toHaveProperty('current_country');
  });
});
