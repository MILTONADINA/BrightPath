/** BPB-ALUMNI-PROFILE-CONSENT (feature 50) row behaviour spec: FR-013. */
import { buildConsentWorld } from '../alumni-consent-fake.spec-helper';
import { putFreeText } from '../alumni-profile-fields.helper';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { AlumniProfileConsentBiographyDto } from '../dto/alumni-profile-consent.dto';

describe('BP-BLUEPRINT-0693-001 FR-013 biography and achievements are bounded, inert and labelled', () => {
  it.each([
    ['<script>alert(1)</script>'],
    ['see javascript:alert(1)'],
    ['bidi ‮ override'],
    ['x'.repeat(1001)],
  ])(
    'BP-BLUEPRINT-0693-001 FR-013 refuses hostile or oversized biography %#',
    async (text) => {
      const { db, deps, subject } = await buildConsentWorld();
      await expect(
        putFreeText(deps, subject, 'BIO', {
          body: text,
          intent_id: 'b',
          expected_version: 0,
        }),
      ).rejects.toMatchObject({ code: 'ALUMNI.FREE_TEXT.INVALID' });
      expect(db.alumni_free_text.rows).toHaveLength(0);
      const dto = plainToInstance(AlumniProfileConsentBiographyDto, {
        text,
        intent_id: 'b',
        expected_version: 0,
      });
      expect((await validate(dto)).length).toBeGreaterThan(0);
    },
  );

  it('BP-BLUEPRINT-0693-001 FR-013 stored text is escaped on output and achievements are labelled UNVERIFIED', async () => {
    const { db, deps, subject, read, grantField } = await buildConsentWorld();
    await putFreeText(deps, subject, 'BIO', {
      body: 'Tom & "Jerry"',
      intent_id: 'b',
      expected_version: 0,
    });
    await putFreeText(deps, subject, 'ACHIEVEMENTS', {
      body: ['Won a prize'],
      intent_id: 'a',
      expected_version: 0,
    });
    expect(await read()).not.toHaveProperty('biography');
    await grantField('BIOGRAPHY');
    await grantField('ACHIEVEMENTS');
    const out = await read();
    expect(out.biography).toEqual({
      text: 'Tom &amp; &quot;Jerry&quot;',
      verification_label: 'UNVERIFIED',
    });
    expect(out.achievements).toEqual([
      { text: 'Won a prize', verification_label: 'UNVERIFIED' },
    ]);
    expect(
      db.alumni_free_text.rows.every(
        (r) => r.provenance === 'SUBJECT_SUBMITTED',
      ),
    ).toBe(true);
  });

  it('BP-BLUEPRINT-0693-001 FR-013 a staff correction is its own version with separate provenance', async () => {
    const { db, deps, subject, staff } = await buildConsentWorld();
    await putFreeText(deps, subject, 'BIO', {
      body: 'First',
      intent_id: 'b1',
      expected_version: 0,
    });
    await putFreeText(deps, staff, 'BIO', {
      body: 'Corrected',
      intent_id: 'b2',
      expected_version: 1,
    });
    expect(
      db.alumni_free_text.rows.map((r) => [
        r.version,
        r.provenance,
        r.corrects_version,
      ]),
    ).toEqual([
      [1, 'SUBJECT_SUBMITTED', null],
      [2, 'STAFF_CORRECTION', 1],
    ]);
    expect(db.alumni_free_text.rows[0].superseded_at).toBeInstanceOf(Date);
  });
});
