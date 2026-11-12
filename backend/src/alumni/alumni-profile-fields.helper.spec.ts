import {
  ALUMNUS,
  makeFakePrisma,
  seedAlumnus,
  TENANT,
  USER,
} from './alumni-consent-fake.spec-helper';
import {
  resolveStaffCtx,
  resolveSubjectCtx,
} from './alumni-consent-context.helper';
import { putExternalLink, putFreeText } from './alumni-profile-fields.helper';
import {
  contactLookupHash,
  listOwnContactPoints,
  putContactPoint,
} from './alumni-contact-points.helper';

const NOW = new Date('2026-11-10T12:00:00Z');
const encryption = {
  encrypt: jest.fn((v: string) => `enc(${Buffer.from(v).toString('base64')})`),
};

beforeAll(() => {
  process.env.ENCRYPTION_KEY ??= 'test-key-test-key-test-key-test-key-0123';
});

async function setup() {
  const db = makeFakePrisma();
  const deps = { ...seedAlumnus(db, NOW), encryption: encryption as never };
  const ctx = await resolveSubjectCtx(deps, TENANT, USER);
  return { db, deps, ctx };
}

describe('FR-008 / US-50.3 contact partition', () => {
  it('FR-008 stores an encrypted versioned value and never copies it onto the alumni row', async () => {
    const { db, deps, ctx } = await setup();
    const res = await putContactPoint(deps, ctx, 'EMAIL', {
      value: 'Ama@Example.com',
      purpose: 'MENTORSHIP',
      expected_version: 0,
      intent_id: 'c1',
    });
    expect(res).toEqual({
      kind: 'EMAIL',
      version: 1,
      purpose: 'MENTORSHIP',
      verified: false,
    });
    const row = db.alumni_contact_points.rows[0];
    expect(row.value_ciphertext).not.toContain('ama@example.com');
    expect(row.value_lookup_hash).toBe(
      contactLookupHash(TENANT, 'EMAIL', 'ama@example.com'),
    );
    expect(db.alumni.rows[0].current_email).toBe('legacy@example.com');
    expect(JSON.stringify(res)).not.toContain('example.com');
  });

  it('US-50.3 revising a contact supersedes the previous version without overwriting it', async () => {
    const { db, deps, ctx } = await setup();
    await putContactPoint(deps, ctx, 'PHONE', {
      value: '+254 700 000 000',
      purpose: 'RESEARCH',
      expected_version: 0,
      intent_id: 'p1',
    });
    await putContactPoint(deps, ctx, 'PHONE', {
      value: '+254 711 111 111',
      purpose: 'RESEARCH',
      expected_version: 1,
      intent_id: 'p2',
    });
    expect(db.alumni_contact_points.rows.map((r) => r.version)).toEqual([1, 2]);
    expect(db.alumni_contact_points.rows[0].superseded_at).toEqual(NOW);
    expect(await listOwnContactPoints(deps, ctx)).toEqual([
      { kind: 'PHONE', version: 2, purpose: 'RESEARCH', verified: false },
    ]);
  });

  it('FR-008 staff cannot write a contact point', async () => {
    const { db, deps } = await setup();
    const staff = await resolveStaffCtx(deps, TENANT, ALUMNUS, USER, {
      tenantWide: true,
      organizationIds: [],
    });
    await expect(
      putContactPoint(deps, staff, 'EMAIL', {
        value: 'x@y.z',
        purpose: 'DIRECTORY',
        expected_version: 0,
        intent_id: 's',
      }),
    ).rejects.toMatchObject({ response: { code: 'ALUMNI.CONSENT.REQUIRED' } });
    expect(db.alumni_contact_points.rows).toHaveLength(0);
  });
});

describe('FR-009 external profile links', () => {
  it('FR-009 stores an approved https link', async () => {
    const { db, deps, ctx } = await setup();
    await putExternalLink(deps, ctx, {
      destination_class: 'LINKEDIN',
      url: 'https://linkedin.com/in/ama',
      expected_version: 0,
      intent_id: 'l1',
    });
    expect(db.alumni_external_profiles.rows[0]).toMatchObject({
      url: 'https://linkedin.com/in/ama',
      validated_at: NOW,
      version: 1,
    });
  });

  it('FR-009 refuses an unapproved destination with ALUMNI.LINK.NOT_ALLOWED and stores nothing', async () => {
    const { db, deps, ctx } = await setup();
    for (const [destination_class, url] of [
      ['LINKEDIN', 'https://linkedin.com.evil.example/in/a'],
      ['LINKEDIN', 'http://linkedin.com/in/a'],
      ['LINKEDIN', 'https://user:pw@linkedin.com/in/a'],
      ['WEBSITE', 'https://example.com'],
    ]) {
      await expect(
        putExternalLink(deps, ctx, {
          destination_class,
          url,
          expected_version: 0,
          intent_id: `bad-${url}`,
        }),
      ).rejects.toMatchObject({
        response: { code: 'ALUMNI.LINK.NOT_ALLOWED' },
      });
    }
    expect(db.alumni_external_profiles.rows).toHaveLength(0);
  });
});

describe('FR-013 bounded, inert free text with provenance', () => {
  it('FR-013 refuses hostile biography markup and stores nothing', async () => {
    const { db, deps, ctx } = await setup();
    for (const body of [
      '<script>alert(1)</script>',
      'click javascript:alert(1)',
      'abc‮def',
      'x'.repeat(1001),
    ]) {
      await expect(
        putFreeText(deps, ctx, 'BIO', {
          body,
          expected_version: 0,
          intent_id: `h-${body.length}-${body.charCodeAt(3)}`,
        }),
      ).rejects.toMatchObject({
        response: { code: 'ALUMNI.FREE_TEXT.INVALID' },
      });
    }
    expect(db.alumni_free_text.rows).toHaveLength(0);
  });

  it('FR-013 subject text is UNVERIFIED and a staff correction is a separate attributable version', async () => {
    const { db, deps, ctx } = await setup();
    await putFreeText(deps, ctx, 'ACHIEVEMENTS', {
      body: ['First prize', 'Captain'],
      expected_version: 0,
      intent_id: 'a1',
    });
    const staff = await resolveStaffCtx(deps, TENANT, ALUMNUS, USER, {
      tenantWide: true,
      organizationIds: [],
    });
    await putFreeText(deps, staff, 'ACHIEVEMENTS', {
      body: ['First prize (regional)'],
      expected_version: 1,
      intent_id: 'a2',
    });
    const rows = db.alumni_free_text.rows;
    expect(
      rows.map((r) => [r.version, r.provenance, r.verification_label]),
    ).toEqual([
      [1, 'SUBJECT_SUBMITTED', 'UNVERIFIED'],
      [1, 'SUBJECT_SUBMITTED', 'UNVERIFIED'],
      [2, 'STAFF_CORRECTION', 'UNVERIFIED'],
    ]);
    expect(rows[0].superseded_at).toEqual(NOW);
    expect(rows[2].corrects_version).toBe(1);
  });
});
