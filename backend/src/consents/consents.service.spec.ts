import {
  ForbiddenException,
  InternalServerErrorException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { ConsentsService } from './consents.service';
import {
  ALUMNUS,
  buildConsentWorld,
  ROW_NOW,
  ROW_WINDOW,
  SCHOOL,
  TENANT,
} from '../alumni/alumni-consent-fake.spec-helper';
import { putContactPoint } from '../alumni/alumni-contact-points.helper';
import { putFieldVisibility } from '../alumni/alumni-field-visibility.helper';
import {
  filterAuthorizedAlumni,
  isPurposeAuthorized,
  readPurposeGrantStates,
} from '../alumni/alumni-purpose-grants.helper';
import { readDirectoryStatus } from '../alumni/alumni-directory-state.helper';
import {
  ALUMNI_GRANT_PURPOSES,
  isConsentSource,
} from '../common/graph-alumni-profile-consent-policy-helper';

function sqlText(call: unknown[]): string {
  const query = call[0] as { strings?: string[] } | string[];
  return (Array.isArray(query) ? query : (query.strings ?? []))
    .join(' ')
    .replace(/\s+/g, ' ');
}

function sqlValues(call: unknown[]): unknown[] {
  if (Array.isArray(call[0])) return call.slice(1);
  return (call[0] as { values?: unknown[] })?.values ?? [];
}

describe('ConsentsService', () => {
  let service: ConsentsService;
  const tx = { $queryRaw: jest.fn(), $executeRaw: jest.fn() };
  const prisma = {
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn(),
    user_roles: { findMany: jest.fn() },
    $transaction: jest.fn((callback: (client: typeof tx) => unknown) =>
      callback(tx),
    ),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(
      (callback: (client: typeof tx) => unknown) => callback(tx),
    );
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConsentsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(ConsentsService);
  });

  describe('checkConsent', () => {
    it('returns a real active tenant-scoped consent', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([{ id: 'consent-A-tag' }]);

      await expect(
        service.checkConsent('user-A-tag', 'tenant-A-tag', 'analytics-tag'),
      ).resolves.toEqual({ opted_in: true });

      const call = prisma.$queryRaw.mock.calls[0];
      expect(sqlText(call)).toContain('tenant_id =');
      expect(sqlText(call)).toContain('granted = true');
      expect(sqlValues(call)).toEqual([
        'tenant-A-tag',
        'user-A-tag',
        'analytics-tag',
      ]);
    });

    it('preserves a successful no-row result as an authoritative opt-out', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([]);
      await expect(
        service.checkConsent('user-A', 'tenant-A', 'sms'),
      ).resolves.toEqual({ opted_in: false });
    });

    it.each([new Error('DB down'), 'non-error outage'])(
      'surfaces lookup outage %p instead of fabricating an opt-out',
      async (failure) => {
        prisma.$queryRaw.mockRejectedValueOnce(failure);
        await expect(
          service.checkConsent('user-A', 'tenant-A', 'sms'),
        ).rejects.toThrow(ServiceUnavailableException);
      },
    );

    it('rejects missing trusted tenant context', async () => {
      await expect(service.checkConsent('user-A', '', 'sms')).rejects.toThrow(
        ForbiddenException,
      );
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });
  });

  describe('grantConsent', () => {
    it('grants once after acquiring the tenant/user/type lock', async () => {
      tx.$executeRaw.mockResolvedValue(1);
      tx.$queryRaw.mockResolvedValueOnce([]);

      await expect(
        service.grantConsent('user-A', 'tenant-A', 'marketing'),
      ).resolves.toEqual({ success: true });

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(sqlText(tx.$executeRaw.mock.calls[0])).toContain(
        'pg_advisory_xact_lock',
      );
      expect(sqlText(tx.$queryRaw.mock.calls[0])).toContain('tenant_id =');
      expect(sqlValues(tx.$queryRaw.mock.calls[0])).toEqual([
        'tenant-A',
        'user-A',
        'marketing',
      ]);
      expect(sqlText(tx.$executeRaw.mock.calls[1])).toContain(
        'INSERT INTO public.data_processing_consents',
      );
      expect(sqlValues(tx.$executeRaw.mock.calls[1])).toEqual([
        'user-A',
        'tenant-A',
        'marketing',
      ]);
    });

    it('preserves an existing active grant without inserting another row', async () => {
      tx.$executeRaw.mockResolvedValue(0);
      tx.$queryRaw.mockResolvedValueOnce([{ id: 'existing-active-tag' }]);

      await expect(
        service.grantConsent('user-A', 'tenant-A', 'marketing'),
      ).resolves.toEqual({ success: true });
      expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
    });

    it('rejects missing tenant context before opening a transaction', async () => {
      await expect(
        service.grantConsent('user-A', '', 'marketing'),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it.each([new Error('write failed'), 'non-error failure'])(
      'surfaces grant failure %p',
      async (failure) => {
        prisma.$transaction.mockRejectedValueOnce(failure);
        await expect(
          service.grantConsent('user-A', 'tenant-A', 'marketing'),
        ).rejects.toThrow(InternalServerErrorException);
      },
    );
  });

  describe('revokeConsent', () => {
    it('revokes only the active row in the current tenant', async () => {
      tx.$executeRaw
        .mockResolvedValueOnce(0) // advisory lock
        .mockResolvedValueOnce(1); // tenant-scoped update

      await expect(
        service.revokeConsent('user-A', 'tenant-B-tag', 'sms-tag'),
      ).resolves.toEqual({ success: true });

      const updateCall = tx.$executeRaw.mock.calls[1];
      expect(sqlText(updateCall)).toContain('WHERE tenant_id =');
      expect(sqlValues(updateCall)).toEqual([
        'tenant-B-tag',
        'user-A',
        'sms-tag',
      ]);
      expect(tx.$executeRaw).toHaveBeenCalledTimes(2);
    });

    it('creates one tenant-scoped opt-out marker when never granted', async () => {
      tx.$executeRaw
        .mockResolvedValueOnce(0) // advisory lock
        .mockResolvedValueOnce(0) // no active row
        .mockResolvedValueOnce(1); // marker insert
      tx.$queryRaw.mockResolvedValueOnce([]);

      await expect(
        service.revokeConsent('user-A', 'tenant-B', 'sms'),
      ).resolves.toEqual({ success: true });
      expect(sqlText(tx.$executeRaw.mock.calls[2])).toContain(
        'granted, revoked_at',
      );
      expect(sqlValues(tx.$executeRaw.mock.calls[2])).toEqual([
        'user-A',
        'tenant-B',
        'sms',
      ]);
    });

    it('preserves an existing never-granted marker without duplicating it', async () => {
      tx.$executeRaw.mockResolvedValueOnce(0).mockResolvedValueOnce(0);
      tx.$queryRaw.mockResolvedValueOnce([{ id: 'marker-tag' }]);

      await expect(
        service.revokeConsent('user-A', 'tenant-B', 'sms'),
      ).resolves.toEqual({ success: true });
      expect(tx.$executeRaw).toHaveBeenCalledTimes(2);
    });

    it('rejects missing tenant context and surfaces write failures', async () => {
      await expect(service.revokeConsent('user-A', '', 'sms')).rejects.toThrow(
        ForbiddenException,
      );
      prisma.$transaction.mockRejectedValueOnce(42);
      await expect(
        service.revokeConsent('user-A', 'tenant-A', 'sms'),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  describe('batchCheckConsents', () => {
    it('maps a non-empty tenant-scoped result without conflating absent users', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([
        { user_id: 'user-1-tag' },
        { user_id: 'user-3-tag' },
      ]);
      const result = await service.batchCheckConsents(
        ['user-1-tag', 'user-2-tag', 'user-3-tag'],
        'analytics-tag',
        'tenant-A-tag',
        'admin-A-tag',
      );

      expect(result).toHaveLength(3);
      expect(result).toEqual([
        { user_id: 'user-1-tag', opted_in: true },
        { user_id: 'user-2-tag', opted_in: false },
        { user_id: 'user-3-tag', opted_in: true },
      ]);
      expect(sqlText(prisma.$queryRaw.mock.calls[0])).toContain('tenant_id =');
      expect(sqlText(prisma.$queryRaw.mock.calls[0])).not.toContain(
        'target_membership',
      );
      expect(sqlValues(prisma.$queryRaw.mock.calls[0])).toEqual([
        ['user-1-tag', 'user-2-tag', 'user-3-tag'],
        'analytics-tag',
        'tenant-A-tag',
      ]);
    });

    it('uses only accepted ADMIN/PRINCIPAL role-row organizations', async () => {
      prisma.user_roles.findMany.mockResolvedValueOnce([
        { role: 'teacher', organization_id: 'school-B-tag' },
        { role: 'principal', organization_id: 'school-A-tag' },
      ]);
      prisma.$queryRaw.mockResolvedValueOnce([{ user_id: 'user-A-tag' }]);

      await expect(
        service.batchCheckConsents(
          ['user-A-tag', 'user-B-tag'],
          'analytics',
          'tenant-A-tag',
          'principal-A-tag',
        ),
      ).resolves.toEqual([
        { user_id: 'user-A-tag', opted_in: true },
        { user_id: 'user-B-tag', opted_in: false },
      ]);

      expect(prisma.user_roles.findMany).toHaveBeenCalledWith({
        where: { user_id: 'principal-A-tag', tenant_id: 'tenant-A-tag' },
        select: { role: true, organization_id: true },
        distinct: ['role', 'organization_id'],
      });
      const consentCall = prisma.$queryRaw.mock.calls[0];
      expect(sqlText(consentCall)).toContain(
        'target_membership.organization_id = ANY',
      );
      expect(sqlValues(consentCall)).toEqual([
        ['user-A-tag', 'user-B-tag'],
        'analytics',
        'tenant-A-tag',
        'tenant-A-tag',
        ['school-A-tag'],
      ]);
      expect(JSON.stringify(sqlValues(consentCall))).not.toContain(
        'school-B-tag',
      );
    });

    it('fails closed when no accepted role row carries authority', async () => {
      prisma.user_roles.findMany.mockResolvedValueOnce([
        { role: 'teacher', organization_id: 'school-A-tag' },
      ]);
      await expect(
        service.batchCheckConsents(
          ['user-A-tag'],
          'analytics',
          'tenant-A-tag',
          'teacher-A-tag',
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('preserves successful empty input/result', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([]);
      await expect(
        service.batchCheckConsents([], 'analytics', 'tenant-A', 'admin-A'),
      ).resolves.toEqual([]);
    });

    it.each([new Error('query timeout'), { code: 'CONNECTION_LOST' }])(
      'surfaces batch lookup outage %p',
      async (failure) => {
        prisma.$queryRaw.mockRejectedValueOnce(failure);
        await expect(
          service.batchCheckConsents(
            ['user-A'],
            'analytics',
            'tenant-A',
            'admin-A',
          ),
        ).rejects.toThrow(ServiceUnavailableException);
      },
    );

    it('rejects missing tenant context', async () => {
      await expect(
        service.batchCheckConsents(['user-A'], 'analytics', '', 'admin-A'),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  it('never copies raw consent failures into any logger sink', async () => {
    const secret = 'postgres://secret-host/tenant-secret P2022';
    const error = jest
      .spyOn((service as any).logger, 'error')
      .mockImplementation(() => undefined);

    prisma.$queryRaw.mockRejectedValueOnce(new Error(secret));
    await expect(
      service.checkConsent('user-A', 'tenant-A', 'sms'),
    ).rejects.toThrow(ServiceUnavailableException);
    prisma.$transaction.mockRejectedValueOnce(new Error(secret));
    await expect(
      service.grantConsent('user-A', 'tenant-A', 'sms'),
    ).rejects.toThrow(InternalServerErrorException);
    prisma.$transaction.mockRejectedValueOnce(new Error(secret));
    await expect(
      service.revokeConsent('user-A', 'tenant-A', 'sms'),
    ).rejects.toThrow(InternalServerErrorException);
    prisma.$queryRaw.mockRejectedValueOnce(new Error(secret));
    await expect(
      service.batchCheckConsents(['user-A'], 'sms', 'tenant-A', 'admin-A'),
    ).rejects.toThrow(ServiceUnavailableException);

    expect(error.mock.calls.map(([message]) => message)).toEqual([
      'checkConsent failed',
      'grantConsent failed',
      'revokeConsent failed',
      'batchCheckConsents failed',
    ]);
    expect(JSON.stringify(error.mock.calls)).not.toContain(secret);
  });
});

/**
 * BPB-ALUMNI-PROFILE-CONSENT (feature 50) D3/D4 anchors. ConsentsService has
 * no alumni path of its own, so these cases drive the alumni consent helpers
 * it sits beside (FR-003, FR-010, US-50.4) against the in-memory Prisma
 * double, and the generic ledger only for its no-row opt-out answer.
 */
describe('BPB-ALUMNI-PROFILE-CONSENT', () => {
  it('primitive BP-BLUEPRINT-0685-AC-001 treats an institution alumni objective as no consent to collect or publish contact or location', async () => {
    // An objective is never a consent source, whatever it names.
    for (const objective of ['events', 'giving', 'mentoring', 'networking']) {
      expect(
        isConsentSource({ kind: 'INSTITUTION_OBJECTIVE', objective }),
      ).toBe(false);
    }

    // The generic ledger reads an objective-named type with no row as opt-out.
    const ledger = { $queryRaw: jest.fn().mockResolvedValue([]) };
    const consents = new ConsentsService(ledger as unknown as PrismaService);
    await expect(
      consents.checkConsent('user-A', 'tenant-A', 'alumni_networking'),
    ).resolves.toEqual({ opted_in: false });

    // Staff acting on the objective can neither collect contact points nor
    // grant location visibility on the alumnus's behalf.
    const { db, deps, staff, read } = await buildConsentWorld();
    await expect(
      putContactPoint(deps, staff, 'EMAIL', {
        value: 'objective@example.com',
        purpose: 'MENTORSHIP',
        intent_id: 'objective-contact',
        expected_version: 0,
      }),
    ).rejects.toMatchObject({ code: 'ALUMNI.CONSENT.REQUIRED' });
    for (const field of ['CITY', 'COUNTRY'] as const) {
      await expect(
        putFieldVisibility(deps, staff, field, {
          ...ROW_WINDOW,
          purpose: 'DIRECTORY',
          audience: 'STAFF',
          expected_version: 0,
          intent_id: `objective-${field}`,
        }),
      ).rejects.toMatchObject({ code: 'ALUMNI.CONSENT.REQUIRED' });
    }
    expect(db.alumni_contact_points.rows).toHaveLength(0);
    expect(db.alumni_field_visibility_grants.rows).toHaveLength(0);

    // Nothing is published: no location and no contact (legacy copies too).
    const out = await read();
    for (const key of [
      'current_city',
      'current_country',
      'current_email',
      'current_phone',
      'is_contactable',
    ]) {
      expect(out).not.toHaveProperty(key);
    }
    expect(JSON.stringify(out)).not.toContain('legacy@example.com');
    expect(out.disclosure).toMatchObject({ granted_fields: [] });
  });

  it('journey BP-BLUEPRINT-0690-AC-001 a donation grants no solicitation or directory permission', async () => {
    const { db, deps, subject } = await buildConsentWorld();
    db.alumni_contributions.rows.push({
      id: 'gift-1',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      alumni_id: ALUMNUS,
      amount: '250.00',
      currency: 'GHS',
    });
    expect(
      isConsentSource({ kind: 'DONATION', contributionId: 'gift-1' }),
    ).toBe(false);

    const states = await readPurposeGrantStates(deps, subject);
    expect(states.map((s) => [s.purpose, s.state])).toEqual(
      ALUMNI_GRANT_PURPOSES.map((p) => [p, 'NONE']),
    );
    for (const purpose of ALUMNI_GRANT_PURPOSES) {
      for (const audience of ['STAFF', 'SAME_SCHOOL_ALUMNI'] as const) {
        expect(
          await isPurposeAuthorized(deps, subject, purpose, audience, ROW_NOW),
        ).toBe(false);
      }
    }
    expect(
      await filterAuthorizedAlumni(
        deps,
        { tenantId: TENANT, organizationId: SCHOOL },
        [ALUMNUS],
        'FUNDRAISING',
        'STAFF',
        ROW_NOW,
      ),
    ).toEqual([]);
    expect(await readDirectoryStatus(deps, subject)).toEqual({
      state: 'PRIVATE',
      version: 0,
      discoverable: false,
    });
    expect(db.alumni_purpose_grants.rows).toHaveLength(0);
    expect(db.alumni_directory_states.rows).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Feature 45 Test Coverage Map, D3 contract anchor (BP-BLUEPRINT-0717).
// ---------------------------------------------------------------------------
import {
  evaluateMentorshipReview,
  explainableFactors,
  relationshipMayBeCreated,
  type MentorshipReviewInput,
} from '../common/graph-alumni-directory-mentorship-policy-helper';

describe('graph-alumni-directory-mentorship D3 contract', () => {
  it('BP-BLUEPRINT-0717-AC-001 Mentor match needs human safeguarding review', async () => {
    const consented = new Set<string>(['tenant-1|mentor-1|mentorship']);
    const prismaDouble = {
      $queryRaw: jest.fn(async (strings: string[], ...values: unknown[]) => {
        expect(strings.join(' ')).toContain('revoked_at IS NULL');
        return consented.has(`${values[0]}|${values[1]}|${values[2]}`)
          ? [{ id: 'c' }]
          : [];
      }),
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const consents = new ConsentsService(prismaDouble as any);
    const consentOf = async (
      user: string,
    ): Promise<MentorshipReviewInput['consent']> =>
      (await consents.checkConsent(user, 'tenant-1', 'mentorship')).opted_in
        ? 'CONFIRMED'
        : 'MISSING';

    // The consenting alumnus' consent is confirmed; an absent learner-side
    // consent is MISSING, never inferred from the proposal.
    expect(await consentOf('mentor-1')).toBe('CONFIRMED');
    expect(await consentOf('mentee-1')).toBe('MISSING');

    // The proposal is explainable (programme/industry/availability only, no score).
    const factors = explainableFactors(
      { programme: 'Science', industry: 'Energy', availability: 'monthly' },
      { programme: 'science', industry: 'Health' },
    );
    expect(factors).toEqual({
      programme: 'MATCH',
      industry: 'NO_MATCH',
      availability: 'STATED',
    });
    expect(Object.keys(factors)).not.toContain('score');

    // The algorithmic proposal alone never creates a relationship.
    expect(relationshipMayBeCreated(null)).toBe(false);

    const base: MentorshipReviewInput = {
      reviewerId: 'reviewer-1',
      mentorUserId: 'mentor-1',
      menteeUserId: 'mentee-1',
      conflict: 'CLEAR',
      suitability: 'SUITABLE',
      disclosure: 'COMPLETE',
      consent: await consentOf('mentee-1'),
      requested: 'APPROVED',
    };
    // missing consent blocks approval in human review
    expect(evaluateMentorshipReview(base)).toEqual({
      ok: false,
      reason: 'SAFEGUARDING_BLOCK',
    });
    consented.add('tenant-1|mentee-1|mentorship');
    const withConsent = { ...base, consent: await consentOf('mentee-1') };
    // a conflicted or unsafe mentor is blocked even with consent
    expect(
      evaluateMentorshipReview({ ...withConsent, conflict: 'FLAGGED' }),
    ).toEqual({ ok: false, reason: 'SAFEGUARDING_BLOCK' });
    expect(
      evaluateMentorshipReview({ ...withConsent, suitability: 'UNSUITABLE' }),
    ).toEqual({ ok: false, reason: 'SAFEGUARDING_BLOCK' });
    // the mentor cannot be their own reviewer
    expect(
      evaluateMentorshipReview({ ...withConsent, reviewerId: 'mentor-1' }),
    ).toEqual({ ok: false, reason: 'SELF_REVIEW' });
    // only a distinct human reviewer with every check passing approves
    const verdict = evaluateMentorshipReview(withConsent);
    expect(verdict).toEqual({ ok: true, decision: 'APPROVED' });
    expect(
      relationshipMayBeCreated({
        decision: 'APPROVED',
        reviewerId: 'reviewer-1',
      }),
    ).toBe(true);
    expect(
      relationshipMayBeCreated({
        decision: 'REJECTED',
        reviewerId: 'reviewer-1',
      }),
    ).toBe(false);
  });
});
