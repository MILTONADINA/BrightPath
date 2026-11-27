/** BPB-ALUMNI-PROFILE-CONSENT (feature 50) row behaviour spec: FR-007. */
import { buildConsentWorld } from '../alumni-consent-fake.spec-helper';

describe('BP-BLUEPRINT-0688-001 FR-007 employment and coarse location need their own per-field grants', () => {
  it('BP-BLUEPRINT-0688-001 FR-007 with no field grant employment, city and country are denied', async () => {
    const { read } = await buildConsentWorld();
    const out = await read();
    expect(out.alumni_employment).toEqual([]);
    expect(out).not.toHaveProperty('current_city');
    expect(out).not.toHaveProperty('current_country');
  });

  it('BP-BLUEPRINT-0688-001 FR-007 a CITY grant releases the city and nothing else', async () => {
    const { read, grantField } = await buildConsentWorld();
    await grantField('CITY');
    const out = await read();
    expect(out.current_city).toBe('Kumasi');
    expect(out).not.toHaveProperty('current_country');
    expect(out.alumni_employment).toEqual([]);
  });

  it('BP-BLUEPRINT-0688-001 FR-007 an EMPLOYER grant releases the employer without job title or industry', async () => {
    const { read, grantField } = await buildConsentWorld();
    await grantField('EMPLOYER');
    const [job] = (await read()).alumni_employment as Array<
      Record<string, unknown>
    >;
    expect(job).toMatchObject({ company_name: 'Acme' });
    expect(job).not.toHaveProperty('job_title');
    expect(job).not.toHaveProperty('industry');
  });
});
