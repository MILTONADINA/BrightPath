import { TertiaryAdmissionReadService } from './tertiary-admission-read.service';
import {
  CASE_QUEUE_READ_ROLES,
  OFFER_HISTORY_MAX,
  caseQueueWhere,
  latestOfferByPosition,
  offerExpired,
  waitlistHistory,
  admissionReadRoles,
} from './tertiary-admission-read.helper';
import { tertiaryClock } from './tertiary-db.helper';
import type { TertiaryActor } from './tertiary-scope.helper';
import { ACTOR, SCHOOL, SIBLING_SCHOOL, TENANT } from './tertiary.spec-helper';

const D = (s: string) => new Date(s);
const SCOPE = { tenant_id: TENANT, organization_id: SCHOOL };
const NOW = D('2026-06-01T12:00:00Z');

const actor: TertiaryActor = {
  tenantId: TENANT,
  actorId: ACTOR,
  scope: { tenantWide: false, organizationIds: [SCHOOL] },
};

function make() {
  const m = (): jest.Mock => jest.fn().mockResolvedValue([]);
  const prisma = {
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: SCHOOL }) },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Lagos' }),
    },
    tertiary_admission_cases: { findMany: m(), findFirst: jest.fn() },
    tertiary_programme_offerings: { findMany: m() },
    tertiary_enrolments: { findMany: m(), findFirst: jest.fn() },
    tertiary_admission_decisions: { findMany: m() },
    tertiary_offer_responses: { findMany: m() },
    tertiary_admission_waitlist_positions: { findMany: m() },
    tertiary_admission_waitlist_offers: { findMany: m() },
    tertiary_admission_identifiers: { findFirst: jest.fn() },
  };
  return { prisma, service: new TertiaryAdmissionReadService(prisma as never) };
}

const caseRow = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  offering_id: 'o1',
  applicant_ref: 'APP',
  applicant_user_id: null,
  declared_conflict_user_ids: [],
  status: 'SUBMITTED',
  version: 1,
  evidence_status: 'OK',
  created_at: D('2026-01-01T00:00:00Z'),
  ...over,
});

const position = (id: string, rank: number) => ({
  id,
  offering_id: 'o1',
  case_id: 'c1',
  priority_rank: rank,
  policy_version_id: 'pv',
  state: 'WAITING',
});

describe('TertiaryAdmissionReadService', () => {
  beforeEach(() => {
    jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW);
  });
  afterEach(() => jest.restoreAllMocks());

  it('refuses out-of-scope schools before any read', async () => {
    const { prisma, service } = make();
    await expect(
      service.admissionIdentifier(actor, 'en1', SIBLING_SCHOOL),
    ).rejects.toMatchObject({ message: 'School not found' });
    expect(prisma.tertiary_enrolments.findFirst).not.toHaveBeenCalled();
  });

  describe('listCases', () => {
    it('joins offering facet and enrolment, hides conflict data', async () => {
      const { prisma, service } = make();
      prisma.tertiary_admission_cases.findMany.mockResolvedValue([
        caseRow('c1', { applicant_user_id: ACTOR }),
        caseRow('c2', { offering_id: 'gone' }),
      ]);
      prisma.tertiary_programme_offerings.findMany.mockResolvedValue([
        { id: 'o1', programme_ref: 'P1', title: 'Law' },
      ]);
      prisma.tertiary_enrolments.findMany.mockResolvedValue([
        { id: 'en1', case_id: 'c1' },
      ]);
      const page = await service.listCases(actor, {
        organization_id: SCHOOL,
        status: 'SUBMITTED',
      } as never);
      expect(page.data[0]).toMatchObject({
        programme_ref: 'P1',
        programme_title: 'Law',
        reviewer_conflicted: true,
        enrolment_id: 'en1',
        submitted_at: '2026-01-01T00:00:00.000Z',
      });
      expect(page.data[1]).toMatchObject({
        programme_ref: null,
        programme_title: null,
        reviewer_conflicted: false,
        enrolment_id: null,
      });
      expect(page.data[0]).not.toHaveProperty('applicant_user_id');
      expect(page.data[0]).not.toHaveProperty('declared_conflict_user_ids');
      expect(page.offerings).toHaveLength(1);
      expect(prisma.tertiary_enrolments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { ...SCOPE, case_id: { in: ['c1', 'c2'] } },
          take: 2,
        }),
      );
      expect(
        prisma.tertiary_programme_offerings.findMany.mock.calls[0][0].where,
      ).toEqual(SCOPE);
    });

    it('skips the enrolment read for an empty page', async () => {
      const { prisma, service } = make();
      const page = await service.listCases(actor, {
        organization_id: SCHOOL,
      } as never);
      expect(page.data).toEqual([]);
      expect(prisma.tertiary_enrolments.findMany).not.toHaveBeenCalled();
    });
  });

  describe('caseQueueWhere', () => {
    const ctx = { tenantId: TENANT, organizationId: SCHOOL, actorId: ACTOR };
    it('only scopes with no filters', () => {
      expect(caseQueueWhere(ctx, {} as never)).toEqual(SCOPE);
    });
    it('conflicted=true selects the caller conflicts', () => {
      expect(
        caseQueueWhere(ctx, {
          conflicted: 'true',
          offering_id: 'o',
          status: 'S',
        } as never),
      ).toEqual({
        ...SCOPE,
        offering_id: 'o',
        status: 'S',
        OR: [
          { applicant_user_id: ACTOR },
          { declared_conflict_user_ids: { has: ACTOR } },
        ],
      });
    });
    it('conflicted=false never treats a null applicant as a wildcard conflict', () => {
      const where = caseQueueWhere(ctx, { conflicted: 'false' } as never);
      expect(where).toEqual({
        ...SCOPE,
        AND: [
          {
            OR: [
              { applicant_user_id: null },
              { applicant_user_id: { not: ACTOR } },
            ],
          },
          { NOT: { declared_conflict_user_ids: { has: ACTOR } } },
        ],
      });
    });
  });

  describe('caseOffer', () => {
    const decision = (id: string, v: number, exp: Date | null) => ({
      id,
      base_version: v,
      notice_ref: `N${v}`,
      appeal_until: D('2026-07-01T00:00:00Z'),
      offer_expires_at: exp,
      created_at: D('2026-05-0' + v + 'T00:00:00Z'),
    });

    it('not-found when the case is outside the school', async () => {
      const { prisma, service } = make();
      prisma.tertiary_admission_cases.findFirst.mockResolvedValue(null);
      await expect(
        service.caseOffer(actor, 'c1', SCHOOL),
      ).rejects.toMatchObject({ message: 'Application not found' });
      expect(prisma.tertiary_admission_cases.findFirst).toHaveBeenCalledWith({
        where: { id: 'c1', ...SCOPE },
        select: {
          id: true,
          status: true,
          applicant_ref: true,
          applicant_user_id: true,
        },
      });
      expect(
        prisma.tertiary_admission_decisions.findMany,
      ).not.toHaveBeenCalled();
    });

    it('not-found when the case has no offer decision', async () => {
      const { prisma, service } = make();
      prisma.tertiary_admission_cases.findFirst.mockResolvedValue({
        id: 'c1',
        status: 'DECIDED',
      });
      await expect(
        service.caseOffer(actor, 'c1', SCHOOL),
      ).rejects.toMatchObject({ message: 'Offer not found' });
    });

    it('returns latest offer, ascending versions, expiry and bounded queries', async () => {
      const { prisma, service } = make();
      prisma.tertiary_admission_cases.findFirst.mockResolvedValue({
        id: 'c1',
        status: 'OFFERED',
      });
      prisma.tertiary_admission_decisions.findMany.mockResolvedValue([
        decision('d2', 2, D('2026-06-01T12:00:00Z')),
        decision('d1', 1, null),
      ]);
      prisma.tertiary_offer_responses.findMany.mockResolvedValue([
        {
          id: 'r2',
          decision_id: 'd2',
          response: 'DECLINE',
          created_at: D('2026-05-09T00:00:00Z'),
        },
        {
          id: 'r1',
          decision_id: 'd1',
          response: 'ACCEPT',
          created_at: D('2026-05-08T00:00:00Z'),
        },
      ]);
      const view = await service.caseOffer(actor, 'c1', SCHOOL);
      expect(view).toMatchObject({
        case_id: 'c1',
        case_status: 'OFFERED',
        expired: true,
        school_timezone: 'Africa/Lagos',
        server_now: NOW.toISOString(),
        current: { decision_id: 'd2', offer_version: 2 },
      });
      expect(view.versions.map((v) => v.decision_id)).toEqual(['d1', 'd2']);
      expect(view.versions[0].offer_expires_at).toBeNull();
      expect(view.responses.map((r) => r.id)).toEqual(['r1', 'r2']);
      expect(view.responses[0].responded_at).toBe('2026-05-08T00:00:00.000Z');
      expect(prisma.tertiary_admission_decisions.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { ...SCOPE, case_id: 'c1', outcome: 'OFFER' },
          take: OFFER_HISTORY_MAX,
        }),
      );
      expect(
        prisma.tertiary_offer_responses.findMany.mock.calls[0][0].where,
      ).toEqual({
        ...SCOPE,
        case_id: 'c1',
      });
    });
  });

  describe('offeringWaitlist', () => {
    it('predicates scope + offering and omits rank cursor when absent', async () => {
      const { prisma, service } = make();
      const page = await service.offeringWaitlist(actor, 'o1', {
        organization_id: SCHOOL,
      } as never);
      expect(page).toEqual({
        data: [],
        next_rank: null,
        server_now: NOW.toISOString(),
      });
      expect(
        prisma.tertiary_admission_waitlist_positions.findMany.mock.calls[0][0]
          .where,
      ).toEqual({ ...SCOPE, offering_id: 'o1' });
      expect(
        prisma.tertiary_admission_waitlist_offers.findMany,
      ).not.toHaveBeenCalled();
    });

    it('pages by rank and joins the latest offer per position', async () => {
      const { prisma, service } = make();
      prisma.tertiary_admission_waitlist_positions.findMany.mockResolvedValue([
        position('p1', 1),
        position('p2', 2),
        position('p3', 3),
      ]);
      prisma.tertiary_admission_waitlist_offers.findMany.mockResolvedValue([
        {
          id: 'w1',
          position_id: 'p1',
          state: 'OFFERED',
          expires_at: D('2026-06-05T00:00:00Z'),
          response_history: [
            { event: 'sent', at: 't1', intent_id: 'secret' },
            { event: 5 },
            null,
          ],
          created_at: D('2026-05-02T00:00:00Z'),
        },
      ]);
      const page = await service.offeringWaitlist(actor, 'o1', {
        organization_id: SCHOOL,
        limit: 2,
        after_rank: 0,
      } as never);
      expect(
        prisma.tertiary_admission_waitlist_positions.findMany.mock.calls[0][0],
      ).toMatchObject({
        where: { ...SCOPE, offering_id: 'o1', priority_rank: { gt: 0 } },
        take: 3,
      });
      expect(page.data).toHaveLength(2);
      expect(page.next_rank).toBe(2);
      expect(page.data[0].latest_offer).toEqual({
        id: 'w1',
        state: 'OFFERED',
        expires_at: '2026-06-05T00:00:00.000Z',
        response_history: [{ event: 'sent', at: 't1' }],
      });
      expect(page.data[1].latest_offer).toBeNull();
      expect(
        prisma.tertiary_admission_waitlist_offers.findMany.mock.calls[0][0],
      ).toMatchObject({
        where: { ...SCOPE, position_id: { in: ['p1', 'p2'] } },
        take: 10,
      });
    });
  });

  describe('caseWaitlist', () => {
    it('requires the case in scope', async () => {
      const { prisma, service } = make();
      prisma.tertiary_admission_cases.findFirst.mockResolvedValue(null);
      await expect(
        service.caseWaitlist(actor, 'c1', SCHOOL),
      ).rejects.toMatchObject({ message: 'Application not found' });
      expect(
        prisma.tertiary_admission_waitlist_positions.findMany,
      ).not.toHaveBeenCalled();
    });

    it('returns bounded positions with timezone', async () => {
      const { prisma, service } = make();
      prisma.tertiary_admission_cases.findFirst.mockResolvedValue({
        id: 'c1',
        status: 'S',
      });
      prisma.tertiary_admission_waitlist_positions.findMany.mockResolvedValue([
        position('p1', 1),
      ]);
      const view = await service.caseWaitlist(actor, 'c1', SCHOOL);
      expect(view).toMatchObject({
        case_id: 'c1',
        school_timezone: 'Africa/Lagos',
        server_now: NOW.toISOString(),
      });
      expect(view.positions).toHaveLength(1);
      expect(
        prisma.tertiary_admission_waitlist_positions.findMany.mock.calls[0][0],
      ).toMatchObject({ where: { ...SCOPE, case_id: 'c1' }, take: 20 });
    });
  });

  describe('admissionIdentifier', () => {
    it('not-found for a foreign enrolment', async () => {
      const { prisma, service } = make();
      prisma.tertiary_enrolments.findFirst.mockResolvedValue(null);
      await expect(
        service.admissionIdentifier(actor, 'en1', SCHOOL),
      ).rejects.toMatchObject({ message: 'Enrolment not found' });
      expect(prisma.tertiary_enrolments.findFirst).toHaveBeenCalledWith({
        where: { id: 'en1', ...SCOPE },
        select: { id: true },
      });
      expect(
        prisma.tertiary_admission_identifiers.findFirst,
      ).not.toHaveBeenCalled();
    });

    it('returns nulls until allocated', async () => {
      const { prisma, service } = make();
      prisma.tertiary_enrolments.findFirst.mockResolvedValue({ id: 'en1' });
      prisma.tertiary_admission_identifiers.findFirst.mockResolvedValue(null);
      await expect(
        service.admissionIdentifier(actor, 'en1', SCHOOL),
      ).resolves.toEqual({
        enrolment_id: 'en1',
        admission_number: null,
        format_version: null,
        allocated_at: null,
      });
    });

    it('returns the allocated number scoped to the enrolment', async () => {
      const { prisma, service } = make();
      prisma.tertiary_enrolments.findFirst.mockResolvedValue({ id: 'en1' });
      prisma.tertiary_admission_identifiers.findFirst.mockResolvedValue({
        admission_number: 'ABC/2026/000001',
        format_version: 'v1',
        allocated_at: D('2026-02-02T00:00:00Z'),
      });
      const view = await service.admissionIdentifier(actor, 'en1', SCHOOL);
      expect(view).toMatchObject({
        admission_number: 'ABC/2026/000001',
        allocated_at: '2026-02-02T00:00:00.000Z',
      });
      expect(
        prisma.tertiary_admission_identifiers.findFirst.mock.calls[0][0].where,
      ).toEqual({ ...SCOPE, enrolment_id: 'en1' });
    });
  });

  describe('pure helpers', () => {
    it('offerExpired treats the expiry instant as expired and null as never', () => {
      expect(offerExpired(null, NOW)).toBe(false);
      expect(offerExpired(NOW, NOW)).toBe(true);
      expect(offerExpired(D('2026-06-01T12:00:01Z'), NOW)).toBe(false);
    });

    it('waitlistHistory ignores non-array storage', () => {
      expect(waitlistHistory(null)).toEqual([]);
      expect(waitlistHistory({ event: 'x', at: 'y' })).toEqual([]);
    });

    it('latestOfferByPosition keeps the newest and tolerates an older later row', () => {
      const mk = (id: string, at: string) => ({
        id,
        position_id: 'p',
        state: 's',
        expires_at: NOW,
        response_history: [],
        created_at: D(at),
      });
      const latest = latestOfferByPosition([
        mk('new', '2026-05-02T00:00:00Z'),
        mk('old', '2026-05-01T00:00:00Z'),
      ]);
      expect(latest.get('p')?.id).toBe('new');
      const flipped = latestOfferByPosition([
        mk('old', '2026-05-01T00:00:00Z'),
        mk('new', '2026-05-02T00:00:00Z'),
      ]);
      expect(flipped.get('p')?.id).toBe('new');
    });

    it('read roles are deny-by-default for no capability', () => {
      expect(admissionReadRoles()).toEqual([]);
      expect(CASE_QUEUE_READ_ROLES.length).toBeGreaterThan(0);
    });
  });
});
