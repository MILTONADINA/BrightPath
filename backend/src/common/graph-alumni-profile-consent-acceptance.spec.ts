import {
  ALUMNUS,
  CONSENT_TABLES,
  makeFakePrisma,
  SCHOOL,
  seedAlumnus,
  STUDENT,
  TENANT,
  USER,
} from '../alumni/alumni-consent-fake.spec-helper';
import {
  resolveStaffCtx,
  resolveSubjectCtx,
} from '../alumni/alumni-consent-context.helper';
import { convertStudentToAlumni } from '../alumni/alumni-conversion.helper';
import {
  isPurposeAuthorized,
  putPurposeGrant,
  readPurposeGrantStates,
  revokePurposeGrant,
} from '../alumni/alumni-purpose-grants.helper';
import { putFieldVisibility } from '../alumni/alumni-field-visibility.helper';
import { discloseAlumniRows } from '../alumni/alumni-disclosure.helper';
import {
  readDirectoryStatus,
  transitionDirectory,
} from '../alumni/alumni-directory-state.helper';
import {
  putExternalLink,
  putFreeText,
} from '../alumni/alumni-profile-fields.helper';
import { putContactPoint } from '../alumni/alumni-contact-points.helper';
import {
  linkAward,
  listAwardProjections,
} from '../alumni/alumni-award-links.helper';
import { readProfileHistory } from '../alumni/alumni-profile-history.helper';
import { refuseNonConformingAlumniWrite } from '../alumni/alumni-conversion.helper';
import { isGrantEffective } from './graph-alumni-profile-consent-policy-helper';

const NOW = new Date('2026-11-10T12:00:00Z');
const WIN = {
  window_start: new Date('2026-11-01T00:00:00Z'),
  window_end: new Date('2027-11-01T00:00:00Z'),
};

beforeAll(() => {
  process.env.ENCRYPTION_KEY ??= 'test-key-test-key-test-key-test-key-0123';
});

async function world() {
  const db = makeFakePrisma();
  const deps = {
    ...seedAlumnus(db, NOW),
    encryption: { encrypt: (v: string) => `enc:${v.length}` } as never,
  };
  const subject = await resolveSubjectCtx(deps, TENANT, USER);
  const staff = await resolveStaffCtx(deps, TENANT, ALUMNUS, USER, {
    tenantWide: true,
    organizationIds: [],
  });
  const row = {
    ...db.alumni.rows[0],
    alumni_employment: [
      {
        company_name: 'Acme',
        job_title: 'Dev',
        industry: 'Tech',
        is_current: true,
      },
    ],
  } as never;
  const directoryRead = async () =>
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
  const grantField = (field: string) =>
    putFieldVisibility(deps, subject, field as never, {
      ...WIN,
      purpose: 'DIRECTORY',
      audience: 'STAFF',
      expected_version: 0,
      intent_id: `f-${field}`,
    });
  return { db, deps, subject, staff, directoryRead, grantField };
}

describe('BPB-ALUMNI-PROFILE-CONSENT', () => {
  it('acceptance BP-BLUEPRINT-0684-AC-001 graduating an adult with memberships requested creates no grant and every purpose reads as opt-out', async () => {
    const db = makeFakePrisma();
    db.students.rows.push({
      id: STUDENT,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      deleted_at: null,
    });
    const created = await convertStudentToAlumni(
      db as never,
      STUDENT,
      TENANT,
      2025,
      { tenantWide: true, organizationIds: [] },
    );
    for (const t of CONSENT_TABLES.filter((n) => n.startsWith('alumni_'))) {
      expect(db[t].rows).toHaveLength(0);
    }
    const ctx = await resolveStaffCtx(
      { prisma: db as never },
      TENANT,
      created.id,
      null,
      { tenantWide: true, organizationIds: [] },
    );
    const states = await readPurposeGrantStates(
      { prisma: db as never, now: () => NOW },
      ctx,
    );
    expect(states.every((s) => s.state === 'NONE')).toBe(true);
  });

  it('acceptance BP-BLUEPRINT-0685-AC-001 an institution objective grants no collection or disclosure', async () => {
    const { db, deps, staff, directoryRead } = await world();
    await expect(
      putPurposeGrant(deps, staff, 'FUNDRAISING', {
        ...WIN,
        audience: 'STAFF',
        expected_version: 0,
        intent_id: 'objective',
      }),
    ).rejects.toMatchObject({ response: { code: 'ALUMNI.CONSENT.REQUIRED' } });
    const out = await directoryRead();
    expect(out).not.toHaveProperty('current_city');
    expect(out).not.toHaveProperty('current_email');
    expect(db.alumni_purpose_grants.rows).toHaveLength(0);
  });

  it('acceptance BP-BLUEPRINT-0686-AC-001 mutable award copies and timestamp changes never decide an award, window, consent or lifecycle', async () => {
    const { db, deps, subject } = await world();
    expect(() =>
      refuseNonConformingAlumniWrite({ degree_obtained: 'PhD' }),
    ).toThrow();
    await putPurposeGrant(deps, subject, 'RESEARCH', {
      ...WIN,
      audience: 'STAFF',
      expected_version: 0,
      intent_id: 'r',
    });
    const row = db.alumni_purpose_grants.rows[0];
    row.created_at = new Date('2001-01-01T00:00:00Z');
    row.updated_at = new Date('2099-01-01T00:00:00Z');
    expect(
      await isPurposeAuthorized(deps, subject, 'RESEARCH', 'STAFF', NOW),
    ).toBe(true);
    expect(
      isGrantEffective(row as never, new Date('2099-01-01T00:00:00Z')),
    ).toBe(false);
    db.alumni.rows[0].organization_id = null;
    await expect(resolveSubjectCtx(deps, TENANT, USER)).rejects.toMatchObject({
      response: { code: 'ALUMNI.AGGREGATE.INCOMPLETE' },
    });
  });

  it('acceptance BP-BLUEPRINT-0687-AC-001 two awards stay two exact immutable associations', async () => {
    const { db, deps, staff } = await world();
    deps.ports.awardFacts.mockImplementation(
      async (_t: string, ref: string) => ({
        award_ref: ref,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        student_id: STUDENT,
        label: ref.toUpperCase(),
        issued_period: '2024',
        immutable: true,
      }),
    );
    for (const ref of ['bsc', 'msc']) {
      await linkAward(deps, staff, {
        award_ref: ref,
        award_version: 1,
        intent_id: ref,
      });
    }
    expect(db.alumni_award_links.rows.map((r) => r.award_ref)).toEqual([
      'bsc',
      'msc',
    ]);
    expect(
      (await listAwardProjections(deps, staff)).map((p) => p.projection?.label),
    ).toEqual(['BSC', 'MSC']);
  });

  it('acceptance BP-BLUEPRINT-0688-AC-001 ungranted employment city and country fields are denied for a discoverable profile', async () => {
    const { deps, subject, directoryRead } = await world();
    await transitionDirectory(deps, subject, 'PUBLISHED', {
      intent_id: 'pub',
      expected_version: 0,
      grant: { audience: 'STAFF', ...WIN },
    });
    expect(await readDirectoryStatus(deps, subject)).toMatchObject({
      discoverable: true,
    });
    const out = await directoryRead();
    expect(out.alumni_employment).toEqual([]);
    expect(out).not.toHaveProperty('current_city');
    expect(out).not.toHaveProperty('current_country');
  });

  it('acceptance BP-BLUEPRINT-0689-AC-001 the directory never exposes contact values and an unapproved link is denied', async () => {
    const { db, deps, subject, directoryRead, grantField } = await world();
    await putContactPoint(deps, subject, 'EMAIL', {
      value: 'secret@school.example',
      purpose: 'MENTORSHIP',
      expected_version: 0,
      intent_id: 'c',
    });
    await grantField('EXTERNAL_LINK');
    await expect(
      putExternalLink(deps, subject, {
        destination_class: 'LINKEDIN',
        url: 'https://evil.example/in/x',
        expected_version: 0,
        intent_id: 'bad',
      }),
    ).rejects.toMatchObject({ response: { code: 'ALUMNI.LINK.NOT_ALLOWED' } });
    const out = JSON.stringify(await directoryRead());
    expect(out).not.toContain('secret@school.example');
    expect(out).not.toContain('legacy@example.com');
    expect(out).not.toContain('evil.example');
    expect(db.alumni_external_profiles.rows).toHaveLength(0);
  });

  it('acceptance BP-BLUEPRINT-0690-AC-001 revoking or expiring one grant denies only its dependent access and neither a donation nor another grant restores it', async () => {
    const { db, deps, subject } = await world();
    db.alumni_contributions.rows.push({
      id: 'd',
      tenant_id: TENANT,
      alumni_id: ALUMNUS,
    });
    for (const p of [
      'MENTORSHIP',
      'RECRUITMENT',
      'RESEARCH',
      'FUNDRAISING',
    ] as const) {
      await putPurposeGrant(deps, subject, p, {
        ...WIN,
        audience: 'STAFF',
        expected_version: 0,
        intent_id: p,
      });
    }
    await revokePurposeGrant(deps, subject, 'FUNDRAISING', {
      expected_version: 1,
      intent_id: 'rv',
    });
    const auth = (
      p: 'MENTORSHIP' | 'RECRUITMENT' | 'RESEARCH' | 'FUNDRAISING',
      at = NOW,
    ) => isPurposeAuthorized(deps, subject, p, 'STAFF', at);
    expect(await auth('FUNDRAISING')).toBe(false);
    expect(await auth('MENTORSHIP')).toBe(true);
    expect(await auth('RECRUITMENT')).toBe(true);
    expect(await auth('RESEARCH', new Date('2028-01-01T00:00:00Z'))).toBe(
      false,
    );
  });

  it('acceptance BP-BLUEPRINT-0691-AC-001 creation is private and a removed or stale grant exposes nothing', async () => {
    const { deps, subject } = await world();
    expect(await readDirectoryStatus(deps, subject)).toMatchObject({
      state: 'PRIVATE',
      discoverable: false,
    });
    await transitionDirectory(deps, subject, 'PUBLISHED', {
      intent_id: 'pub',
      expected_version: 0,
      grant: { audience: 'SAME_SCHOOL_ALUMNI', ...WIN },
    });
    await revokePurposeGrant(deps, subject, 'DIRECTORY', {
      expected_version: 1,
      intent_id: 'rv',
    });
    expect(await readDirectoryStatus(deps, subject)).toMatchObject({
      discoverable: false,
    });
  });

  it('acceptance BP-BLUEPRINT-0692-AC-001 granting industry alone leaves every other field denied', async () => {
    const { directoryRead, grantField } = await world();
    await grantField('INDUSTRY');
    const out = await directoryRead();
    expect(out.alumni_employment).toEqual([
      { industry: 'Tech', is_current: true },
    ]);
    for (const key of [
      'current_city',
      'current_country',
      'biography',
      'achievements',
      'external_profile',
    ]) {
      expect(out).not.toHaveProperty(key);
    }
  });

  it('acceptance BP-BLUEPRINT-0693-AC-001 hostile biography and unverified achievements render safely with separate provenance', async () => {
    const { deps, subject, directoryRead, grantField } = await world();
    await expect(
      putFreeText(deps, subject, 'BIO', {
        body: '<img src=x onerror=alert(1)>',
        expected_version: 0,
        intent_id: 'h',
      }),
    ).rejects.toMatchObject({ response: { code: 'ALUMNI.FREE_TEXT.INVALID' } });
    await putFreeText(deps, subject, 'ACHIEVEMENTS', {
      body: ['Rank #1 & "best"'],
      expected_version: 0,
      intent_id: 'a',
    });
    await grantField('ACHIEVEMENTS');
    expect((await directoryRead()).achievements).toEqual([
      {
        text: 'Rank #1 &amp; &quot;best&quot;',
        verification_label: 'UNVERIFIED',
      },
    ]);
  });

  it('acceptance BP-BLUEPRINT-0694-AC-001 linking two awards and revising contacts keeps separate versions', async () => {
    const { deps, subject, staff } = await world();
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
      award_ref: 'one',
      award_version: 1,
      intent_id: '1',
    });
    await linkAward(deps, staff, {
      award_ref: 'two',
      award_version: 1,
      intent_id: '2',
    });
    const before = await readProfileHistory(deps, staff);
    await putContactPoint(deps, subject, 'PHONE', {
      value: '+233 20 000 0000',
      purpose: 'RESEARCH',
      expected_version: 0,
      intent_id: 'p',
    });
    const after = await readProfileHistory(deps, staff);
    expect(after.awards).toEqual(before.awards);
    expect(after.contacts).toHaveLength(1);
    expect(after.identity.version).toBe(before.identity.version);
  });
});
