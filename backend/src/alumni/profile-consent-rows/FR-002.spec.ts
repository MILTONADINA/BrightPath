/** BPB-ALUMNI-PROFILE-CONSENT (feature 50) row behaviour spec: FR-002. */
import {
  buildConsentWorld,
  makeFakePrisma,
  SCHOOL,
  STUDENT,
  TENANT,
} from '../alumni-consent-fake.spec-helper';
import {
  convertStudentToAlumni,
  refuseNonConformingAlumniWrite,
} from '../alumni-conversion.helper';
import { isConsentSource } from '../../common/graph-alumni-profile-consent-policy-helper';

describe('BP-BLUEPRINT-0684-001 FR-002 no Boolean default stands for consent', () => {
  it('BP-BLUEPRINT-0684-001 FR-002 a conversion pins the legacy is_contactable flag to false', async () => {
    const db = makeFakePrisma();
    db.students.rows.push({
      id: STUDENT,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      deleted_at: null,
    });
    await convertStudentToAlumni(db as never, STUDENT, TENANT, 2025, {
      tenantWide: true,
      organizationIds: [],
    });
    expect(db.alumni.rows[0].is_contactable).toBe(false);
  });

  it('BP-BLUEPRINT-0684-001 FR-002 a legacy is_contactable=true row discloses no contact and no flag', async () => {
    const { db, read } = await buildConsentWorld();
    expect(db.alumni.rows[0].is_contactable).toBe(true);
    const out = await read();
    expect(out).not.toHaveProperty('is_contactable');
    expect(out).not.toHaveProperty('current_email');
    expect(out).not.toHaveProperty('current_phone');
  });

  it('BP-BLUEPRINT-0684-001 FR-002 a staff write of the Boolean is refused with ALUMNI.CONSENT.REQUIRED', () => {
    expect(() =>
      refuseNonConformingAlumniWrite({ is_contactable: true }),
    ).toThrow(expect.objectContaining({ code: 'ALUMNI.CONSENT.REQUIRED' }));
  });

  it('BP-BLUEPRINT-0684-001 FR-002 a Boolean flag is never a consent source', () => {
    expect(
      isConsentSource({ kind: 'BOOLEAN_FLAG', flag: 'is_contactable' }),
    ).toBe(false);
    expect(isConsentSource({ kind: 'SUBJECT_GRANT', alumniId: 'a' })).toBe(
      true,
    );
  });
});
