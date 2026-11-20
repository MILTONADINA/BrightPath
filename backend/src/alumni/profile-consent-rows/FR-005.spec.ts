/** BPB-ALUMNI-PROFILE-CONSENT (feature 50) row behaviour spec: FR-005. */
import {
  buildConsentWorld,
  ROW_NOW,
  ROW_WINDOW,
} from '../alumni-consent-fake.spec-helper';
import { refuseNonConformingAlumniWrite } from '../alumni-conversion.helper';
import {
  isPurposeAuthorized,
  putPurposeGrant,
} from '../alumni-purpose-grants.helper';
import { isGrantEffective } from '../../common/graph-alumni-profile-consent-policy-helper';

describe('BP-BLUEPRINT-0686-001 FR-005 award evidence is authoritative and timestamps decide nothing', () => {
  it('BP-BLUEPRINT-0686-001 FR-005 an edit of graduation_year or degree_obtained is refused with ALUMNI.AWARD.AUTHORITY_ONLY', () => {
    for (const data of [
      { graduation_year: 2030 },
      { degree_obtained: 'PhD' },
    ]) {
      expect(() => refuseNonConformingAlumniWrite(data)).toThrow(
        expect.objectContaining({ code: 'ALUMNI.AWARD.AUTHORITY_ONLY' }),
      );
    }
    expect(() =>
      refuseNonConformingAlumniWrite(
        { degree_obtained: 'BSc' },
        { creating: true },
      ),
    ).toThrow(expect.objectContaining({ code: 'ALUMNI.AWARD.AUTHORITY_ONLY' }));
    expect(() =>
      refuseNonConformingAlumniWrite({ full_name: 'Ama' }),
    ).not.toThrow();
  });

  it('BP-BLUEPRINT-0686-001 FR-005 staff reads never emit the mutable award copies', async () => {
    const { read } = await buildConsentWorld();
    const out = await read();
    expect(out).not.toHaveProperty('degree_obtained');
    expect(out).not.toHaveProperty('graduation_year');
  });

  it('BP-BLUEPRINT-0686-001 FR-005 rewriting created_at or updated_at never moves a consent window', async () => {
    const { db, deps, subject } = await buildConsentWorld();
    await putPurposeGrant(deps, subject, 'RESEARCH', {
      ...ROW_WINDOW,
      audience: 'STAFF',
      expected_version: 0,
      intent_id: 'r',
    });
    const row = db.alumni_purpose_grants.rows[0];
    row.created_at = new Date('1999-01-01T00:00:00Z');
    row.updated_at = new Date('2099-01-01T00:00:00Z');
    expect(
      await isPurposeAuthorized(deps, subject, 'RESEARCH', 'STAFF', ROW_NOW),
    ).toBe(true);
    expect(
      isGrantEffective(row as never, new Date('2099-01-01T00:00:00Z')),
    ).toBe(false);
  });
});
