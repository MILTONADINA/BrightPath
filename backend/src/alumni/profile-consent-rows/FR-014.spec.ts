/** BPB-ALUMNI-PROFILE-CONSENT (feature 50) row behaviour spec: FR-014. */
import {
  buildConsentWorld,
  SCHOOL,
  STUDENT,
  TENANT,
} from '../alumni-consent-fake.spec-helper';
import { linkAward } from '../alumni-award-links.helper';
import { putContactPoint } from '../alumni-contact-points.helper';
import { readProfileHistory } from '../alumni-profile-history.helper';

describe('BP-BLUEPRINT-0694-001 FR-014 identity, awards, contacts and visibility version separately', () => {
  it('BP-BLUEPRINT-0694-001 FR-014 linking two awards and revising a contact leave identity and graduation untouched', async () => {
    const { db, deps, subject, staff, grantField } = await buildConsentWorld();
    deps.ports.awardFacts.mockImplementation(
      async (_t: string, ref: string) => ({
        award_ref: ref,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        student_id: STUDENT,
        label: ref,
        issued_period: '2024',
        immutable: true,
      }),
    );
    await linkAward(deps, staff, {
      award_ref: 'bsc',
      award_version: 1,
      intent_id: 'a1',
    });
    await linkAward(deps, staff, {
      award_ref: 'msc',
      award_version: 1,
      intent_id: 'a2',
    });
    for (const [i, value] of ['a@example.com', 'b@example.com'].entries()) {
      await putContactPoint(deps, subject, 'EMAIL', {
        value,
        purpose: 'MENTORSHIP',
        intent_id: `c${i}`,
        expected_version: i,
      });
    }
    await grantField('CITY');
    const history = await readProfileHistory(deps, staff);
    expect(history.identity).toEqual({
      alumni_id: subject.alumniId,
      version: 1,
    });
    expect(history.awards).toHaveLength(2);
    expect(history.contacts.map((c) => c.version)).toEqual([2, 1]);
    expect(history.contacts[1].superseded_at).toBeInstanceOf(Date);
    expect(history.visibility).toHaveLength(1);
    expect(db.alumni.rows[0]).toMatchObject({
      identity_version: 1,
      graduation_year: 2024,
    });
    expect(JSON.stringify(history)).not.toContain('@example.com');
  });
});
