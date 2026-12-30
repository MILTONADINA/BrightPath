/**
 * FR-012 (BP-COMMUNITY-CAPABILITY-001; AC BP-COMMUNITY-CAPABILITY-AC-001).
 *
 * The alumni boundary applies the community-capability policy: no implicit
 * enrolment, no implicit recognition, no phone projection, no implicit
 * audience, and each purpose needs its own current consent + lawful basis +
 * resource authority, re-read at every request.
 */
import { HttpException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertCommunityPurposeAllowed,
  assertNoImplicitAlumniEnrolmentUpdate,
  CommunityConsentSource,
  COMMUNITY_REFUSAL_ERROR_CODES,
  NO_COMMUNITY_CONSENT_SOURCE,
  redactAlumniContact,
  resolveCommunityAudience,
  withoutImplicitAlumniEnrolment,
  withoutImplicitRecognition,
} from './alumni-community-capability.helper';
import { listAlumniPage } from './alumni-list.helper';
import { AlumniRecordsService } from './alumni-records.service';
import { AlumniEventsService } from './alumni-events.service';
import { AlumniService } from './alumni.service';
import type { CommunityConsent } from '../common/ux-journeys/community-capability.policy';

jest.mock('./alumni-organization-scope.helper', () => ({
  ...jest.requireActual('./alumni-organization-scope.helper'),
  assertStudentInAlumniScope: jest.fn().mockResolvedValue(undefined),
  assertAlumniInScope: jest.fn().mockResolvedValue('org-a'),
}));

jest.mock('./alumni-events-tenant-guard', () => ({
  ...jest.requireActual('./alumni-events-tenant-guard'),
  addContributionIdempotently: jest.fn(
    async (_p: unknown, data: unknown) => data,
  ),
}));

const NOW = Date.parse('2026-11-12T10:00:00Z');
const TENANT = 'tenant-fr012';
const TENANT_WIDE = { tenantWide: true, organizationIds: [] };

function refusalOf(fn: () => unknown): Record<string, unknown> {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(HttpException);
    const ex = e as HttpException;
    expect(ex.getStatus()).toBe(403);
    return ex.getResponse() as Record<string, unknown>;
  }
  throw new Error('expected a community refusal');
}

async function asyncRefusalOf(
  p: Promise<unknown>,
): Promise<Record<string, unknown>> {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(HttpException);
    return (e as HttpException).getResponse() as Record<string, unknown>;
  }
  throw new Error('expected a community refusal');
}

function sourceOf(consents: CommunityConsent[]): CommunityConsentSource {
  return { consentsFor: jest.fn(async () => consents) };
}

describe('FR-012 alumni community capability boundary', () => {
  describe('no implicit enrolment', () => {
    it('writes is_contactable=false on create when absent', () => {
      expect(
        withoutImplicitAlumniEnrolment({ student_id: 's1' }).is_contactable,
      ).toBe(false);
    });

    it('refuses an explicit is_contactable=true (a staff flag is not consent)', () => {
      const body = refusalOf(() =>
        withoutImplicitAlumniEnrolment({ is_contactable: true }),
      );
      expect(body.code).toBe(COMMUNITY_REFUSAL_ERROR_CODES.no_current_consent);
      expect(body.details).toEqual({
        refusal: 'no_current_consent',
        purpose: 'directory',
      });
    });

    it('refuses turning contactability on by update, in both input shapes', () => {
      refusalOf(() =>
        assertNoImplicitAlumniEnrolmentUpdate({ is_contactable: true }),
      );
      refusalOf(() =>
        assertNoImplicitAlumniEnrolmentUpdate({
          is_contactable: { set: true },
        }),
      );
    });

    it('allows withdrawing contactability and untouched updates', () => {
      expect(() =>
        assertNoImplicitAlumniEnrolmentUpdate({ is_contactable: false }),
      ).not.toThrow();
      expect(() => assertNoImplicitAlumniEnrolmentUpdate({})).not.toThrow();
    });
  });

  describe('no implicit recognition', () => {
    // Feature 44 retired the legacy public_acknowledgment column (it
    // defaulted to true): no recognition flag is ever written, so an absent or
    // false flag never reaches the row.
    it('never writes a recognition flag (the defaulted-true column is retired)', () => {
      expect(withoutImplicitRecognition({ description: 'gift' })).toEqual({
        description: 'gift',
      });
      expect(
        withoutImplicitRecognition({
          description: 'gift',
          public_acknowledgment: false,
        }),
      ).not.toHaveProperty('public_acknowledgment');
    });

    it('refuses an explicit public acknowledgment without consent', () => {
      const body = refusalOf(() =>
        withoutImplicitRecognition({ public_acknowledgment: true }),
      );
      expect(body.details).toEqual({
        refusal: 'no_current_consent',
        purpose: 'recognition',
      });
    });
  });

  describe('no phone projection', () => {
    it('strips every phone-like field from a row', () => {
      const out = redactAlumniContact({
        id: 'a1',
        current_email: 'x@example.test',
        current_phone: '+254700000000',
        whatsapp_number: '+254700000001',
        mobile: '+254700000002',
      });
      expect(out).toEqual({ id: 'a1', current_email: 'x@example.test' });
    });
  });

  describe('separate consent per purpose', () => {
    const person = { personId: 'p1' };
    const base = {
      tenantId: TENANT,
      organizationId: 'org-a',
      person,
      hasResourceAuthority: true,
      nowMs: NOW,
    };

    it('denies every purpose by default (no consent store exists)', async () => {
      for (const purpose of [
        'directory',
        'fundraising',
        'mentoring',
        'recognition',
        'publication',
      ] as const) {
        const body = await asyncRefusalOf(
          assertCommunityPurposeAllowed(NO_COMMUNITY_CONSENT_SOURCE, {
            ...base,
            purpose,
          }),
        );
        expect(body.details).toEqual({
          refusal: 'no_current_consent',
          purpose,
        });
      }
    });

    it('a consent for one purpose never authorizes another', async () => {
      const source = sourceOf([
        {
          personId: 'p1',
          purpose: 'mentoring',
          lawfulBasis: 'consent',
          grantedAtMs: NOW - 1000,
        },
      ]);
      await expect(
        assertCommunityPurposeAllowed(source, {
          ...base,
          purpose: 'mentoring',
        }),
      ).resolves.toBeUndefined();
      const body = await asyncRefusalOf(
        assertCommunityPurposeAllowed(source, {
          ...base,
          purpose: 'fundraising',
        }),
      );
      expect((body.details as { refusal: string }).refusal).toBe(
        'no_current_consent',
      );
    });

    it('needs a lawful basis and resource authority as well as consent', async () => {
      const noBasis = sourceOf([
        { personId: 'p1', purpose: 'publication', grantedAtMs: NOW - 1 },
      ]);
      expect(
        (
          (
            await asyncRefusalOf(
              assertCommunityPurposeAllowed(noBasis, {
                ...base,
                purpose: 'publication',
              }),
            )
          ).details as { refusal: string }
        ).refusal,
      ).toBe('no_lawful_basis');

      const withBasis = sourceOf([
        {
          personId: 'p1',
          purpose: 'publication',
          lawfulBasis: 'consent',
          grantedAtMs: NOW - 1,
        },
      ]);
      expect(
        (
          (
            await asyncRefusalOf(
              assertCommunityPurposeAllowed(withBasis, {
                ...base,
                purpose: 'publication',
                hasResourceAuthority: false,
              }),
            )
          ).details as { refusal: string }
        ).refusal,
      ).toBe('no_resource_authority');
    });

    it('re-reads consent at each request so a withdrawal denies next time', async () => {
      const consent: CommunityConsent = {
        personId: 'p1',
        purpose: 'fundraising',
        lawfulBasis: 'consent',
        grantedAtMs: NOW - 1000,
      };
      const source = sourceOf([consent]);
      await expect(
        assertCommunityPurposeAllowed(source, {
          ...base,
          purpose: 'fundraising',
        }),
      ).resolves.toBeUndefined();
      consent.withdrawnAtMs = NOW - 1;
      await asyncRefusalOf(
        assertCommunityPurposeAllowed(source, {
          ...base,
          purpose: 'fundraising',
        }),
      );
      expect(source.consentsFor).toHaveBeenCalledTimes(2);
      expect(source.consentsFor).toHaveBeenCalledWith(TENANT, 'org-a', ['p1']);
    });
  });

  describe('no implicit audience', () => {
    it.each(['all_parents', 'all parents', 'whole_school', ''])(
      'refuses the string audience %p',
      async (requested) => {
        const body = await asyncRefusalOf(
          resolveCommunityAudience(NO_COMMUNITY_CONSENT_SOURCE, {
            tenantId: TENANT,
            organizationId: null,
            requested,
            purpose: 'fundraising',
            hasResourceAuthority: true,
            nowMs: NOW,
          }),
        );
        expect(body.details).toEqual({
          refusal: 'implicit_audience',
          purpose: 'audience',
        });
      },
    );

    it('keeps only explicitly consented persons from an explicit list', async () => {
      const ids = await resolveCommunityAudience(
        sourceOf([
          {
            personId: 'p2',
            purpose: 'fundraising',
            lawfulBasis: 'consent',
            grantedAtMs: NOW - 1,
          },
        ]),
        {
          tenantId: TENANT,
          organizationId: 'org-a',
          requested: [
            { personId: 'p1', graduated: true, guardianOf: ['s9'] },
            { personId: 'p2' },
          ],
          purpose: 'fundraising',
          hasResourceAuthority: true,
          nowMs: NOW,
        },
      );
      expect(ids).toEqual(['p2']);
    });
  });

  describe('wired into the existing alumni paths', () => {
    const create = jest.fn(
      async ({ data }: { data: Record<string, unknown> }) => data,
    );
    const findFirst = jest.fn();
    const findMany = jest.fn();
    const prisma = {
      alumni: { create, findFirst, findMany },
      // Feature 48 FR-004: the identity is scoped to the student's own leaf school.
      students: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: 'org-a' }),
      },
    } as unknown as PrismaService;
    const records = new AlumniRecordsService(prisma);
    const events = new AlumniEventsService(prisma);
    const facade = new AlumniService(records, events);

    beforeEach(() => jest.clearAllMocks());

    it('manual create writes is_contactable=false', async () => {
      await records.createAlumni(
        { tenant_id: TENANT, student_id: 's1', graduation_year: 2026 },
        TENANT_WIDE,
      );
      expect(create.mock.calls[0][0].data.is_contactable).toBe(false);
    });

    it('graduation conversion writes is_contactable=false', async () => {
      findFirst.mockResolvedValueOnce(null);
      await records.convertToAlumni('s1', TENANT, 2026, TENANT_WIDE);
      expect(create.mock.calls[0][0].data).toMatchObject({
        tenant_id: TENANT,
        is_contactable: false,
      });
    });

    it('facade update refuses turning contactability on before any write', () => {
      const update = jest.spyOn(records, 'updateAlumni');
      refusalOf(() =>
        facade.updateAlumni(
          'a1',
          TENANT,
          { is_contactable: true },
          TENANT_WIDE,
        ),
      );
      expect(update).not.toHaveBeenCalled();
    });

    it('list/search never projects current_phone', async () => {
      findMany.mockResolvedValueOnce([
        { id: 'a1', graduation_year: 2026, current_phone: '+254700000000' },
      ]);
      const page = await listAlumniPage(prisma, TENANT, TENANT_WIDE, {
        search: '+2547',
      });
      expect(page.data[0]).not.toHaveProperty('current_phone');
      expect(findMany.mock.calls[0][0].where.tenant_id).toBe(TENANT);
    });

    it('detail read never projects current_phone', async () => {
      jest.spyOn(records, 'findAlumniById').mockResolvedValueOnce({
        id: 'a1',
        current_phone: '+254700000000',
      } as never);
      const row = await facade.findAlumniById('a1', TENANT, TENANT_WIDE);
      expect(row).not.toHaveProperty('current_phone');
    });

    it('contribution writes no public acknowledgment (feature 44 retired the column)', async () => {
      const written = (await events.addContribution(
        {
          tenant_id: TENANT,
          alumni_id: 'a1',
          contribution_type: 'monetary',
          description: 'gift',
        },
        TENANT_WIDE,
      )) as unknown as Record<string, unknown>;
      expect(written).not.toHaveProperty('public_acknowledgment');
    });
  });
});
