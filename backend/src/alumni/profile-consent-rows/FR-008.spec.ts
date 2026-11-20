/** BPB-ALUMNI-PROFILE-CONSENT (feature 50) row behaviour spec: FR-008. */
import {
  buildConsentWorld,
  ROW_WINDOW,
} from '../alumni-consent-fake.spec-helper';
import {
  putContactPoint,
  listOwnContactPoints,
} from '../alumni-contact-points.helper';
import { putFieldVisibility } from '../alumni-field-visibility.helper';

describe('BP-BLUEPRINT-0689-001 FR-008 verified contact values live only in the contact partition', () => {
  it('BP-BLUEPRINT-0689-001 FR-008 a contact update stores ciphertext and a lookup hash, never the plain value', async () => {
    const { db, deps, subject } = await buildConsentWorld();
    const out = await putContactPoint(deps, subject, 'EMAIL', {
      value: 'ama@example.com',
      purpose: 'MENTORSHIP',
      intent_id: 'c1',
      expected_version: 0,
    });
    expect(out).toEqual({
      kind: 'EMAIL',
      version: 1,
      purpose: 'MENTORSHIP',
      verified: false,
    });
    const row = db.alumni_contact_points.rows[0];
    expect(JSON.stringify(row)).not.toContain('ama@example.com');
    expect(row.value_lookup_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(
      JSON.stringify(await listOwnContactPoints(deps, subject)),
    ).not.toContain('ama@');
  });

  it('BP-BLUEPRINT-0689-001 FR-008 the directory read never emits a contact value or the legacy copies', async () => {
    const { deps, subject, read } = await buildConsentWorld();
    await putContactPoint(deps, subject, 'PHONE', {
      value: '+233201234567',
      purpose: 'MENTORSHIP',
      intent_id: 'c2',
      expected_version: 0,
    });
    const text = JSON.stringify(await read());
    expect(text).not.toContain('+233201234567');
    expect(text).not.toContain('legacy@example.com');
    expect(text).not.toContain('+233200000000');
  });

  it('BP-BLUEPRINT-0689-001 FR-008 a CONTACT field can never be granted to the directory purpose', async () => {
    const { deps, subject } = await buildConsentWorld();
    await expect(
      putFieldVisibility(deps, subject, 'CONTACT', {
        ...ROW_WINDOW,
        purpose: 'DIRECTORY',
        audience: 'STAFF',
        expected_version: 0,
        intent_id: 'v',
      }),
    ).rejects.toMatchObject({ code: 'ALUMNI.FIELD.NOT_GRANTED' });
  });

  it('BP-BLUEPRINT-0689-001 FR-008 staff cannot write a contact point on the alumnus behalf', async () => {
    const { deps, staff } = await buildConsentWorld();
    await expect(
      putContactPoint(deps, staff, 'EMAIL', {
        value: 'x@example.com',
        purpose: 'MENTORSHIP',
        intent_id: 'c3',
        expected_version: 0,
      }),
    ).rejects.toMatchObject({ code: 'ALUMNI.CONSENT.REQUIRED' });
  });
});
