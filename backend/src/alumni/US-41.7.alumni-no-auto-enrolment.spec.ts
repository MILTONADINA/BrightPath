/**
 * US-41.7 scenario "Graduation or guardianship enrols nobody in a directory"
 * (AC BP-COMMUNITY-CAPABILITY-AC-001; requirement BP-COMMUNITY-CAPABILITY-001).
 *
 * Given an adult learner graduates and a parent holds a guardian link, and no
 * alumni/PTA consent record exists for either person: neither appears in a
 * directory, no number is exposed, fundraising/mentoring/recognition return
 * "no current consent", "all parents" cannot be addressed, a later withdrawal
 * takes effect at the next boundary, and the implicit-enrolment signal is 0.
 */
import { HttpException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AlumniRecordsService } from './alumni-records.service';
import { AlumniEventsService } from './alumni-events.service';
import { AlumniService } from './alumni.service';
import {
  assertCommunityPurposeAllowed,
  CommunityConsentSource,
  NO_COMMUNITY_CONSENT_SOURCE,
  resolveCommunityAudience,
} from './alumni-community-capability.helper';
import {
  CommunityConsent,
  implicitEnrolments,
} from '../common/ux-journeys/community-capability.policy';

jest.mock('./alumni-organization-scope.helper', () => ({
  ...jest.requireActual('./alumni-organization-scope.helper'),
  assertStudentInAlumniScope: jest.fn().mockResolvedValue(undefined),
}));

const NOW = Date.parse('2026-11-12T10:00:00Z');
const TENANT = 'tenant-us417';
const SCHOOL = 'school-us417';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

async function refusal(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(HttpException);
    const body = (e as HttpException).getResponse() as {
      details: { refusal: string };
    };
    return body.details.refusal;
  }
  throw new Error('expected a refusal');
}

describe('US-41.7 graduation or guardianship enrols nobody', () => {
  const rows: Array<Record<string, unknown>> = [];
  const create = jest.fn(
    async ({ data }: { data: Record<string, unknown> }) => {
      const row = { id: `alumni-${rows.length + 1}`, ...data };
      rows.push(row);
      return row;
    },
  );
  const findFirst = jest.fn().mockResolvedValue(null);
  const findMany = jest.fn(async (_args: unknown) =>
    rows.map((r) => ({ ...r })),
  );
  const prisma = {
    alumni: { create, findFirst, findMany },
    // Feature 48 FR-004: the identity is scoped to the student's own leaf school.
    students: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: SCHOOL }),
    },
    // Feature 50: listings disclose only fields under a current visibility
    // grant; no grant exists for either person here.
    alumni_field_visibility_grants: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    alumni_free_text: { findMany: jest.fn().mockResolvedValue([]) },
    alumni_external_profiles: { findMany: jest.fn().mockResolvedValue([]) },
  } as unknown as PrismaService;
  const records = new AlumniRecordsService(prisma);
  const facade = new AlumniService(records, new AlumniEventsService(prisma));

  const graduate = { personId: 'adult-learner', graduated: true };
  const guardian = { personId: 'parent-1', guardianOf: ['child-1'] };

  beforeAll(async () => {
    // Given an adult learner graduates (student -> alumni conversion).
    await records.convertToAlumni('adult-learner', TENANT, 2026, SCOPE);
  });

  it('the graduation writes no directory/contact enrolment', () => {
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      tenant_id: TENANT,
      is_contactable: false,
      current_phone: null,
    });
  });

  it('no alumni search or listing exposes a phone number', async () => {
    rows[0].current_phone = '+254700000000'; // later captured by staff
    const page = await facade.findAllAlumni(TENANT, { search: '0700' }, SCOPE);
    for (const row of page.data) {
      expect(row).not.toHaveProperty('current_phone');
    }
    // Every query keeps the tenant predicate and the leaf-school predicate.
    const where = findMany.mock.calls[0][0] as unknown as {
      where: Record<string, unknown>;
    };
    expect(where.where.tenant_id).toBe(TENANT);
    expect(JSON.stringify(where.where)).toContain(SCHOOL);
  });

  it.each(['fundraising', 'mentoring', 'recognition', 'directory'] as const)(
    '%s returns "no current consent" for the graduate and the guardian',
    async (purpose) => {
      for (const person of [graduate, guardian]) {
        expect(
          await refusal(
            assertCommunityPurposeAllowed(NO_COMMUNITY_CONSENT_SOURCE, {
              tenantId: TENANT,
              organizationId: SCHOOL,
              person,
              purpose,
              hasResourceAuthority: true,
              nowMs: NOW,
            }),
          ),
        ).toBe('no_current_consent');
      }
    },
  );

  it('no caller can address "all parents" or any implicit audience', async () => {
    for (const requested of ['all_parents', 'all_guardians', 'all_alumni']) {
      expect(
        await refusal(
          resolveCommunityAudience(NO_COMMUNITY_CONSENT_SOURCE, {
            tenantId: TENANT,
            organizationId: SCHOOL,
            requested,
            purpose: 'fundraising',
            hasResourceAuthority: true,
            nowMs: NOW,
          }),
        ),
      ).toBe('implicit_audience');
    }
    // An explicit list of status-only persons yields an empty audience.
    await expect(
      resolveCommunityAudience(NO_COMMUNITY_CONSENT_SOURCE, {
        tenantId: TENANT,
        organizationId: SCHOOL,
        requested: [graduate, guardian],
        purpose: 'fundraising',
        hasResourceAuthority: true,
        nowMs: NOW,
      }),
    ).resolves.toEqual([]);
  });

  it('a later consent then withdrawal takes effect at the next boundary', async () => {
    const consents: CommunityConsent[] = [];
    const source: CommunityConsentSource = {
      consentsFor: async () => consents,
    };
    const input = {
      tenantId: TENANT,
      organizationId: SCHOOL,
      person: graduate,
      purpose: 'mentoring' as const,
      hasResourceAuthority: true,
      nowMs: NOW,
    };
    consents.push({
      personId: graduate.personId,
      purpose: 'mentoring',
      lawfulBasis: 'consent',
      grantedAtMs: NOW - 60_000,
    });
    await expect(
      assertCommunityPurposeAllowed(source, input),
    ).resolves.toBeUndefined();
    consents[0].withdrawnAtMs = NOW - 1;
    expect(await refusal(assertCommunityPurposeAllowed(source, input))).toBe(
      'no_current_consent',
    );
  });

  it('signal "implicit enrollment/publication" stays at zero', () => {
    const contactable = rows
      .filter((r) => r.is_contactable === true)
      .map((r) => String(r.id));
    expect(implicitEnrolments(contactable, [], NOW)).toEqual([]);
  });
});
