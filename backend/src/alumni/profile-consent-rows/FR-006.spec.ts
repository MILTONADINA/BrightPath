/** BPB-ALUMNI-PROFILE-CONSENT (feature 50) row behaviour spec: FR-006. */
import {
  buildConsentWorld,
  SCHOOL,
  STUDENT,
  TENANT,
} from '../alumni-consent-fake.spec-helper';
import { linkAward, listAwardProjections } from '../alumni-award-links.helper';

function authority(studentId = STUDENT) {
  return async (_t: string, ref: string) => ({
    award_ref: ref,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    student_id: studentId,
    label: `Label ${ref}`,
    issued_period: '2024',
    immutable: true as const,
  });
}

describe('BP-BLUEPRINT-0687-001 FR-006 programme associations reference exact immutable awards', () => {
  it('BP-BLUEPRINT-0687-001 FR-006 no authority answer means no link and no label', async () => {
    const { db, deps, staff } = await buildConsentWorld();
    await expect(
      linkAward(deps, staff, {
        award_ref: 'bsc',
        award_version: 1,
        intent_id: 'a',
      }),
    ).rejects.toMatchObject({ code: 'ALUMNI.AWARD.AUTHORITY_ONLY' });
    expect(db.alumni_award_links.rows).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0687-001 FR-006 an award issued to another student is refused', async () => {
    const { deps, staff } = await buildConsentWorld();
    deps.ports.awardFacts.mockImplementation(authority('someone-else'));
    await expect(
      linkAward(deps, staff, {
        award_ref: 'bsc',
        award_version: 1,
        intent_id: 'a',
      }),
    ).rejects.toMatchObject({ code: 'ALUMNI.AWARD.AUTHORITY_ONLY' });
  });

  it('BP-BLUEPRINT-0687-001 FR-006 two awards are two associations and labels are projections from the authority', async () => {
    const { db, deps, staff } = await buildConsentWorld();
    deps.ports.awardFacts.mockImplementation(authority());
    await linkAward(deps, staff, {
      award_ref: 'bsc',
      award_version: 1,
      intent_id: 'a',
    });
    await linkAward(deps, staff, {
      award_ref: 'msc',
      award_version: 3,
      intent_id: 'b',
    });
    expect(
      db.alumni_award_links.rows.map((r) => [r.award_ref, r.award_version]),
    ).toEqual([
      ['bsc', 1],
      ['msc', 3],
    ]);
    expect(db.alumni_award_links.rows.every((r) => !('label' in r))).toBe(true);
    const projections = await listAwardProjections(deps, staff);
    expect(projections.map((p) => p.projection?.label)).toEqual([
      'Label bsc',
      'Label msc',
    ]);
    expect(db.alumni.rows[0].degree_obtained).toBe('Legacy copy');
  });
});
