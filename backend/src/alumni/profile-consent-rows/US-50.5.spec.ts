/** BPB-ALUMNI-PROFILE-CONSENT (feature 50) row behaviour spec: US-50.5. */
import {
  buildConsentWorld,
  SCHOOL,
  STUDENT,
  TENANT,
} from '../alumni-consent-fake.spec-helper';
import { linkAward, listAwardProjections } from '../alumni-award-links.helper';
import { putContactPoint } from '../alumni-contact-points.helper';
import { readProfileHistory } from '../alumni-profile-history.helper';
import { refuseNonConformingAlumniWrite } from '../alumni-conversion.helper';
import { UpdateAlumniDto } from '../dto/alumni.dto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

describe('US-50.5 awards are immutable references; streams version independently', () => {
  it('US-50.5 an edited degree copy is refused and only the authority supplies the projection', async () => {
    const dto = plainToInstance(UpdateAlumniDto, {
      degree_obtained: 'Fake PhD',
    });
    expect(
      await validate(dto, { whitelist: true, forbidNonWhitelisted: true }),
    ).toEqual([]);
    expect(() => refuseNonConformingAlumniWrite({ ...dto })).toThrow(
      expect.objectContaining({ code: 'ALUMNI.AWARD.AUTHORITY_ONLY' }),
    );
    const { deps, staff } = await buildConsentWorld();
    deps.ports.awardFacts.mockImplementation(
      async (_t: string, ref: string) => ({
        award_ref: ref,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        student_id: STUDENT,
        label: `Authority ${ref}`,
        issued_period: '2024',
        immutable: true,
      }),
    );
    await linkAward(deps, staff, {
      award_ref: 'bsc',
      award_version: 1,
      intent_id: 'a',
    });
    expect((await listAwardProjections(deps, staff))[0].projection?.label).toBe(
      'Authority bsc',
    );
  });

  it('US-50.5 two awards and a revised contact leave graduation history and identity unchanged', async () => {
    const { db, deps, subject, staff } = await buildConsentWorld();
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
    await putContactPoint(deps, subject, 'PHONE', {
      value: '+233201111111',
      purpose: 'MENTORSHIP',
      intent_id: 'c1',
      expected_version: 0,
    });
    await putContactPoint(deps, subject, 'PHONE', {
      value: '+233202222222',
      purpose: 'MENTORSHIP',
      intent_id: 'c2',
      expected_version: 1,
    });
    const history = await readProfileHistory(deps, staff);
    expect(history.awards).toHaveLength(2);
    expect(history.contacts).toHaveLength(2);
    expect(db.alumni.rows[0]).toMatchObject({
      graduation_year: 2024,
      identity_version: 1,
    });
  });
});
