import {
  ALUMNUS,
  makeFakePrisma,
  SCHOOL,
  seedAlumnus,
  TENANT,
  USER,
} from './alumni-consent-fake.spec-helper';
import { resolveSubjectCtx } from './alumni-consent-context.helper';
import { putFieldVisibility } from './alumni-field-visibility.helper';
import { discloseAlumniRows } from './alumni-disclosure.helper';
import { putExternalLink, putFreeText } from './alumni-profile-fields.helper';

const NOW = new Date('2026-11-10T12:00:00Z');
const WINDOW = {
  window_start: new Date('2026-11-01T00:00:00Z'),
  window_end: new Date('2027-11-01T00:00:00Z'),
};

async function setup() {
  const db = makeFakePrisma();
  const deps = seedAlumnus(db, NOW);
  const ctx = await resolveSubjectCtx(deps, TENANT, USER);
  const row = {
    ...db.alumni.rows[0],
    alumni_employment: [
      {
        company_name: 'Acme Ltd',
        job_title: 'Engineer',
        industry: 'Telecommunications',
        is_current: true,
      },
    ],
  } as never;
  const read = async () =>
    (
      await discloseAlumniRows(
        db as never,
        TENANT,
        [SCHOOL],
        [row],
        'STAFF',
        'DIRECTORY',
        NOW,
      )
    )[0] as Record<string, unknown>;
  const grantField = (field: string, version = 0) =>
    putFieldVisibility(deps, ctx, field as never, {
      ...WINDOW,
      purpose: 'DIRECTORY',
      audience: 'STAFF',
      expected_version: version,
      intent_id: `v-${field}-${version}`,
    });
  return { db, deps, ctx, read, grantField };
}

describe('FR-007 / FR-012 per-field disclosure', () => {
  it('FR-012 with no grants only identity leaves the server', async () => {
    const { read } = await setup();
    const out = await read();
    expect(out.id).toBe(ALUMNUS);
    expect(out.alumni_employment).toEqual([]);
    for (const key of [
      'current_city',
      'current_country',
      'current_email',
      'current_phone',
      'is_contactable',
      'linkedin_url',
      'degree_obtained',
      'graduation_year',
      'biography',
      'achievements',
      'external_profile',
    ]) {
      expect(out).not.toHaveProperty(key);
    }
  });

  it('FR-012 granting industry only leaves employer, location, contact and biography denied', async () => {
    const { read, grantField } = await setup();
    await grantField('INDUSTRY');
    const out = await read();
    expect(out.alumni_employment).toEqual([
      { industry: 'Telecommunications', is_current: true },
    ]);
    expect(out).not.toHaveProperty('current_city');
    expect(out).not.toHaveProperty('biography');
    expect(out.disclosure).toMatchObject({ granted_fields: ['INDUSTRY'] });
  });

  it('FR-007 city and country are disclosed only under their own grants', async () => {
    const { read, grantField } = await setup();
    await grantField('CITY');
    const out = await read();
    expect(out.current_city).toBe('Kumasi');
    expect(out).not.toHaveProperty('current_country');
  });

  it('FR-012 a grant for another audience does not disclose to staff', async () => {
    const { deps, ctx, read } = await setup();
    await putFieldVisibility(deps, ctx, 'EMPLOYER', {
      ...WINDOW,
      purpose: 'DIRECTORY',
      audience: 'SAME_SCHOOL_ALUMNI',
      expected_version: 0,
      intent_id: 'aud',
    });
    expect((await read()).alumni_employment).toEqual([]);
  });

  it('FR-008 contact values are never disclosed, even with a CONTACT grant for another purpose', async () => {
    const { deps, ctx, read } = await setup();
    await putFieldVisibility(deps, ctx, 'CONTACT', {
      ...WINDOW,
      purpose: 'MENTORSHIP',
      audience: 'STAFF',
      expected_version: 0,
      intent_id: 'c',
    });
    const out = JSON.stringify(await read());
    expect(out).not.toContain('legacy@example.com');
    expect(out).not.toContain('+233200000000');
  });

  it('FR-008 a CONTACT field cannot be granted to the directory purpose', async () => {
    const { deps, ctx } = await setup();
    await expect(
      putFieldVisibility(deps, ctx, 'CONTACT', {
        ...WINDOW,
        purpose: 'DIRECTORY',
        audience: 'STAFF',
        expected_version: 0,
        intent_id: 'cd',
      }),
    ).rejects.toMatchObject({ response: { code: 'ALUMNI.FIELD.NOT_GRANTED' } });
  });

  it('FR-013 biography is disclosed escaped and achievements carry an unverified label', async () => {
    const { deps, ctx, read, grantField } = await setup();
    await putFreeText(deps, ctx, 'BIO', {
      body: 'Engineer & mentor "at large"',
      expected_version: 0,
      intent_id: 'bio',
    });
    await putFreeText(deps, ctx, 'ACHIEVEMENTS', {
      body: ['Won a prize'],
      expected_version: 0,
      intent_id: 'ach',
    });
    await grantField('BIOGRAPHY');
    await grantField('ACHIEVEMENTS');
    const out = await read();
    expect(out.biography).toEqual({
      text: 'Engineer &amp; mentor &quot;at large&quot;',
      verification_label: 'UNVERIFIED',
    });
    expect(out.achievements).toEqual([
      { text: 'Won a prize', verification_label: 'UNVERIFIED' },
    ]);
  });

  it('FR-009 a validated link is shown only under its own grant', async () => {
    const { deps, ctx, read, grantField } = await setup();
    await putExternalLink(deps, ctx, {
      destination_class: 'LINKEDIN',
      url: 'https://www.linkedin.com/in/ama',
      expected_version: 0,
      intent_id: 'l',
    });
    expect(await read()).not.toHaveProperty('external_profile');
    await grantField('EXTERNAL_LINK');
    expect((await read()).external_profile).toEqual({
      destination_class: 'LINKEDIN',
      url: 'https://www.linkedin.com/in/ama',
    });
  });
});
