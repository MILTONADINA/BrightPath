import {
  ALUMNUS,
  makeFakePrisma,
  SCHOOL,
  seedAlumnus,
  STUDENT,
  TENANT,
  USER,
} from './alumni-consent-fake.spec-helper';
import {
  resolveStaffCtx,
  resolveSubjectCtx,
} from './alumni-consent-context.helper';
import { linkAward, listAwardProjections } from './alumni-award-links.helper';
import { readProfileHistory } from './alumni-profile-history.helper';
import { putContactPoint } from './alumni-contact-points.helper';
import { putFieldVisibility } from './alumni-field-visibility.helper';

const NOW = new Date('2026-11-10T12:00:00Z');
const AWARDS: Record<string, { label: string; issued_period: string }> = {
  'bsc-1': { label: 'BSc Computer Science', issued_period: '2022' },
  'msc-1': { label: 'MSc Data Science', issued_period: '2024' },
};

beforeAll(() => {
  process.env.ENCRYPTION_KEY ??= 'test-key-test-key-test-key-test-key-0123';
});

async function setup() {
  const db = makeFakePrisma();
  const deps = seedAlumnus(db, NOW);
  deps.ports.awardFacts.mockImplementation(async (_t: string, ref: string) =>
    AWARDS[ref]
      ? {
          award_ref: ref,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          student_id: STUDENT,
          immutable: true,
          ...AWARDS[ref],
        }
      : null,
  );
  const staff = await resolveStaffCtx(deps, TENANT, ALUMNUS, USER, {
    tenantWide: true,
    organizationIds: [],
  });
  return { db, deps, staff };
}

describe('FR-006 / US-50.5 immutable award associations', () => {
  it('FR-006 two awards are two associations, each projected from its own issuance', async () => {
    const { db, deps, staff } = await setup();
    await linkAward(deps, staff, {
      award_ref: 'bsc-1',
      award_version: 1,
      intent_id: 'a1',
    });
    await linkAward(deps, staff, {
      award_ref: 'msc-1',
      award_version: 1,
      intent_id: 'a2',
    });
    expect(db.alumni_award_links.rows).toHaveLength(2);
    expect(db.alumni_award_links.rows[0]).not.toHaveProperty('label');
    const projections = await listAwardProjections(deps, staff);
    expect(projections.map((p) => p.projection?.label)).toEqual([
      'BSc Computer Science',
      'MSc Data Science',
    ]);
    // The mutable alumni copies are untouched and never the label source.
    expect(db.alumni.rows[0].degree_obtained).toBe('Legacy copy');
  });

  it('FR-005 an award the authority does not publish is refused with ALUMNI.AWARD.AUTHORITY_ONLY', async () => {
    const { db, deps, staff } = await setup();
    await expect(
      linkAward(deps, staff, {
        award_ref: 'made-up',
        award_version: 1,
        intent_id: 'x',
      }),
    ).rejects.toMatchObject({
      response: { code: 'ALUMNI.AWARD.AUTHORITY_ONLY' },
    });
    expect(db.alumni_award_links.rows).toHaveLength(0);
  });

  it('FR-005 an award issued to another student is refused', async () => {
    const { deps, staff } = await setup();
    deps.ports.awardFacts.mockResolvedValueOnce({
      award_ref: 'bsc-1',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      student_id: 'someone-else',
      label: 'BSc',
      issued_period: '2022',
      immutable: true,
    });
    await expect(
      linkAward(deps, staff, {
        award_ref: 'bsc-1',
        award_version: 1,
        intent_id: 'y',
      }),
    ).rejects.toMatchObject({
      response: { code: 'ALUMNI.AWARD.AUTHORITY_ONLY' },
    });
  });

  it('FR-006 without an authority answer a link shows no label rather than a copy', async () => {
    const { db, deps, staff } = await setup();
    await linkAward(deps, staff, {
      award_ref: 'bsc-1',
      award_version: 1,
      intent_id: 'a1',
    });
    deps.ports.awardFacts.mockResolvedValue(null);
    expect((await listAwardProjections(deps, staff))[0].projection).toBeNull();
    expect(db.alumni.rows[0].degree_obtained).toBe('Legacy copy');
  });
});

describe('FR-014 / US-50.5 separately versioned history', () => {
  it('FR-014 linking two awards and revising contacts leave separate version streams', async () => {
    const { deps, staff } = await setup();
    const withEnc = {
      ...deps,
      encryption: { encrypt: (v: string) => `enc:${v.length}` } as never,
    };
    const subject = await resolveSubjectCtx(deps, TENANT, USER);
    await linkAward(deps, staff, {
      award_ref: 'bsc-1',
      award_version: 1,
      intent_id: 'a1',
    });
    await linkAward(deps, staff, {
      award_ref: 'msc-1',
      award_version: 1,
      intent_id: 'a2',
    });
    const before = await readProfileHistory(deps, staff);
    for (const [i, value] of ['a@x.io', 'b@x.io'].entries()) {
      await putContactPoint(withEnc, subject, 'EMAIL', {
        value,
        purpose: 'MENTORSHIP',
        expected_version: i,
        intent_id: `c${i}`,
      });
    }
    await putFieldVisibility(deps, subject, 'INDUSTRY', {
      purpose: 'DIRECTORY',
      audience: 'STAFF',
      window_start: new Date('2026-11-01T00:00:00Z'),
      window_end: new Date('2027-11-01T00:00:00Z'),
      expected_version: 0,
      intent_id: 'v',
    });
    const after = await readProfileHistory(deps, staff);
    expect(after.awards).toEqual(before.awards);
    expect(after.identity).toEqual({ alumni_id: ALUMNUS, version: 1 });
    expect(after.contacts.map((c) => c.version)).toEqual([2, 1]);
    expect(after.visibility).toHaveLength(1);
    expect(JSON.stringify(after)).not.toContain('@x.io');
  });

  it('US-50.5 history is refused outside the alumnus leaf school', async () => {
    const { deps } = await setup();
    await expect(
      resolveStaffCtx(deps, TENANT, ALUMNUS, USER, {
        tenantWide: false,
        organizationIds: ['00000000-0000-4000-8000-0000000000ff'],
      }),
    ).rejects.toThrow('Alumni not found');
  });
});
