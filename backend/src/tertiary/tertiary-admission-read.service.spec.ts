import { ErrorCode } from '../common/errors/error-codes';
import { tertiaryClock } from './tertiary-db.helper';
import {
  CASE_QUEUE_READ_ROLES,
  IDENTIFIER_READ_ROLES,
  OFFER_READ_ROLES,
  WAITLIST_READ_ROLES,
  admissionReadRoles,
  caseQueueWhere,
  latestOfferByPosition,
  offerExpired,
  waitlistHistory,
} from './tertiary-admission-read.helper';
import { TertiaryAdmissionReadService } from './tertiary-admission-read.service';
import {
  ACTOR,
  SCHOOL,
  SIBLING_SCHOOL,
  TENANT,
  actorFor,
} from './tertiary.spec-helper';

const NOW = new Date('2026-06-15T10:00:00Z');
const notFound = { response: { code: ErrorCode.TERTIARY_NOT_FOUND } };
const SCOPE = { tenant_id: TENANT, organization_id: SCHOOL };
const OTHER = '99999999-9999-4999-8999-999999999999';

type Fn = jest.Mock;
function prismaMock() {
  const t = () => ({ findMany: jest.fn().mockResolvedValue([]), findFirst: jest.fn().mockResolvedValue(null) });
  const p = {
    organizations: { findFirst: jest.fn(async ({ where }) => (where.id === SCHOOL && where.tenant_id === TENANT ? { id: SCHOOL } : null)) },
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }) },
    tertiary_admission_cases: t(),
    tertiary_programme_offerings: t(),
    tertiary_enrolments: t(),
    tertiary_admission_decisions: t(),
    tertiary_offer_responses: t(),
    tertiary_admission_waitlist_positions: t(),
    tertiary_admission_waitlist_offers: t(),
    tertiary_admission_identifiers: t(),
  };
  return p;
}
const whereOf = (fn: Fn, call = 0) => fn.mock.calls[call][0].where;

const caseRow = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  offering_id: 'off-1',
  applicant_ref: `app-${id}`,
  applicant_user_id: null,
  declared_conflict_user_ids: [],
  status: 'SUBMITTED',
  version: 1,
  evidence_status: 'VALID',
  created_at: NOW,
  ...over,
});
const decision = (v: number, expires: Date | null) => ({
  id: `dec-${v}`,
  base_version: v,
  notice_ref: `N-${v}`,
  appeal_until: NOW,
  offer_expires_at: expires,
  created_at: new Date(NOW.getTime() - v),
});
const position = (rank: number) => ({
  id: `pos-${rank}`,
  offering_id: 'off-1',
  case_id: `case-${rank}`,
  priority_rank: rank,
  policy_version_id: 'pol-1',
  state: 'WAITING',
});

describe('TertiaryAdmissionReadService', () => {
  let p: ReturnType<typeof prismaMock>;
  let svc: TertiaryAdmissionReadService;
  const actor = actorFor();
  beforeEach(() => {
    p = prismaMock();
    svc = new TertiaryAdmissionReadService(p as never);
    jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW);
  });
  afterEach(() => jest.restoreAllMocks());

  describe('school resolution', () => {
    it('denies a school outside the actor scope without querying', async () => {
      await expect(
        svc.listCases(actor, { organization_id: SIBLING_SCHOOL } as never),
      ).rejects.toMatchObject(notFound);
      expect(p.organizations.findFirst).not.toHaveBeenCalled();
    });
    it('denies a school missing from the caller tenant', async () => {
      await expect(
        svc.caseOffer(actorFor([OTHER]), 'c', OTHER),
      ).rejects.toMatchObject(notFound);
      expect(p.tertiary_admission_cases.findFirst).not.toHaveBeenCalled();
    });
  });

  describe('listCases', () => {
    it('pages scoped cases and joins offering and enrolment', async () => {
      p.tertiary_admission_cases.findMany.mockResolvedValue([
        caseRow('c1', { applicant_user_id: ACTOR }),
        caseRow('c2', { declared_conflict_user_ids: [ACTOR], offering_id: 'off-x' }),
        caseRow('c3'),
      ]);
      p.tertiary_programme_offerings.findMany.mockResolvedValue([
        { id: 'off-1', programme_ref: 'P1', title: 'Prog' },
      ]);
      p.tertiary_enrolments.findMany.mockResolvedValue([{ id: 'enr-1', case_id: 'c1' }]);
      const out = await svc.listCases(actor, {
        organization_id: SCHOOL,
        limit: 2,
        after: 'c0',
        offering_id: 'off-1',
        status: 'SUBMITTED',
      } as never);
      const args = p.tertiary_admission_cases.findMany.mock.calls[0][0];
      expect(args.where).toMatchObject({ ...SCOPE, offering_id: 'off-1', status: 'SUBMITTED' });
      expect(args).toMatchObject({ take: 3, cursor: { id: 'c0' }, skip: 1 });
      expect(whereOf(p.tertiary_enrolments.findMany)).toEqual({
        ...SCOPE,
        case_id: { in: ['c1', 'c2'] },
      });
      expect(whereOf(p.tertiary_programme_offerings.findMany)).toEqual(SCOPE);
      expect(out.next_cursor).toBe('c2');
      expect(out.data).toEqual([
        expect.objectContaining({
          id: 'c1',
          programme_ref: 'P1',
          programme_title: 'Prog',
          reviewer_conflicted: true,
          enrolment_id: 'enr-1',
          submitted_at: NOW.toISOString(),
        }),
        expect.objectContaining({
          id: 'c2',
          programme_ref: null,
          programme_title: null,
          reviewer_conflicted: true,
          enrolment_id: null,
        }),
      ]);
      expect(out.data[0]).not.toHaveProperty('applicant_user_id');
      expect(out.data[0]).not.toHaveProperty('declared_conflict_user_ids');
    });

    it('skips the enrolment join on an empty page', async () => {
      const out = await svc.listCases(actor, { organization_id: SCHOOL } as never);
      expect(p.tertiary_enrolments.findMany).not.toHaveBeenCalled();
      expect(out).toEqual({ data: [], next_cursor: null, offerings: [] });
    });
  });

  describe('caseQueueWhere conflict filter', () => {
    const ctx = { tenantId: TENANT, organizationId: SCHOOL, actorId: ACTOR };
    it('conflicted=true matches the caller as applicant or declared conflict', () => {
      expect(caseQueueWhere(ctx, { conflicted: 'true' } as never)).toEqual({
        ...SCOPE,
        OR: [
          { applicant_user_id: ACTOR },
          { declared_conflict_user_ids: { has: ACTOR } },
        ],
      });
    });
    it('conflicted=false treats a null applicant as not the caller', () => {
      const where = caseQueueWhere(ctx, { conflicted: 'false' } as never);
      expect(where).toEqual({
        ...SCOPE,
        AND: [
          { OR: [{ applicant_user_id: null }, { applicant_user_id: { not: ACTOR } }] },
          { NOT: { declared_conflict_user_ids: { has: ACTOR } } },
        ],
      });
    });
    it('no filters keep only the scope', () => {
      expect(caseQueueWhere(ctx, {} as never)).toEqual(SCOPE);
    });
  });

  describe('caseOffer', () => {
    it('hides a case outside the school', async () => {
      await expect(svc.caseOffer(actor, 'c1', SCHOOL)).rejects.toMatchObject(notFound);
      expect(whereOf(p.tertiary_admission_cases.findFirst)).toEqual({ id: 'c1', ...SCOPE });
    });

    it('answers not-found when the case has no offer', async () => {
      p.tertiary_admission_cases.findFirst.mockResolvedValue({ id: 'c1', status: 'SUBMITTED' });
      await expect(svc.caseOffer(actor, 'c1', SCHOOL)).rejects.toMatchObject(notFound);
    });

    it('returns current offer, versions oldest-first and history', async () => {
      p.tertiary_admission_cases.findFirst.mockResolvedValue({ id: 'c1', status: 'OFFERED' });
      p.tertiary_admission_decisions.findMany.mockResolvedValue([
        decision(2, NOW),
        decision(1, null),
      ]);
      p.tertiary_offer_responses.findMany.mockResolvedValue([
        { id: 'r2', decision_id: 'dec-2', response: 'DECLINE', created_at: NOW },
        { id: 'r1', decision_id: 'dec-1', response: 'ACCEPT', created_at: NOW },
      ]);
      const out = await svc.caseOffer(actor, 'c1', SCHOOL);
      expect(whereOf(p.tertiary_admission_decisions.findMany)).toEqual({
        ...SCOPE,
        case_id: 'c1',
        outcome: 'OFFER',
      });
      expect(whereOf(p.tertiary_offer_responses.findMany)).toEqual({ ...SCOPE, case_id: 'c1' });
      expect(out.case_status).toBe('OFFERED');
      expect(out.current).toMatchObject({ decision_id: 'dec-2', offer_version: 2, offer_expires_at: NOW.toISOString() });
      expect(out.expired).toBe(true);
      expect(out.school_timezone).toBe('Africa/Nairobi');
      expect(out.server_now).toBe(NOW.toISOString());
      expect(out.versions.map((v) => v.offer_version)).toEqual([1, 2]);
      expect(out.versions[0].offer_expires_at).toBeNull();
      expect(out.responses.map((r) => r.id)).toEqual(['r1', 'r2']);
      expect(out.responses[0].responded_at).toBe(NOW.toISOString());
    });
  });

  describe('offeringWaitlist', () => {
    it('keysets on rank and joins the latest offer per position', async () => {
      p.tertiary_admission_waitlist_positions.findMany.mockResolvedValue([
        position(4),
        position(5),
        position(6),
      ]);
      const older = new Date(NOW.getTime() - 1000);
      p.tertiary_admission_waitlist_offers.findMany.mockResolvedValue([
        { id: 'o-old', position_id: 'pos-4', state: 'EXPIRED', expires_at: NOW, response_history: null, created_at: older },
        { id: 'o-new', position_id: 'pos-4', state: 'OPEN', expires_at: NOW, response_history: [{ event: 'ISSUED', at: 'x', intent_id: 'secret' }, { bogus: 1 }, null], created_at: NOW },
      ]);
      const out = await svc.offeringWaitlist(actor, 'off-1', {
        organization_id: SCHOOL,
        limit: 2,
        after_rank: 3,
      } as never);
      const args = p.tertiary_admission_waitlist_positions.findMany.mock.calls[0][0];
      expect(args.where).toEqual({ ...SCOPE, offering_id: 'off-1', priority_rank: { gt: 3 } });
      expect(args.take).toBe(3);
      expect(whereOf(p.tertiary_admission_waitlist_offers.findMany)).toEqual({
        ...SCOPE,
        position_id: { in: ['pos-4', 'pos-5'] },
      });
      expect(out.next_rank).toBe(5);
      expect(out.data[0].latest_offer).toEqual({
        id: 'o-new',
        state: 'OPEN',
        expires_at: NOW.toISOString(),
        response_history: [{ event: 'ISSUED', at: 'x' }],
      });
      expect(out.data[1].latest_offer).toBeNull();
    });

    it('last page has no next rank and no offer read', async () => {
      const out = await svc.offeringWaitlist(actor, 'off-1', { organization_id: SCHOOL } as never);
      expect(whereOf(p.tertiary_admission_waitlist_positions.findMany)).toEqual({ ...SCOPE, offering_id: 'off-1' });
      expect(p.tertiary_admission_waitlist_offers.findMany).not.toHaveBeenCalled();
      expect(out).toMatchObject({ data: [], next_rank: null });
    });
  });

  describe('caseWaitlist', () => {
    it('requires the case in scope', async () => {
      await expect(svc.caseWaitlist(actor, 'c1', SCHOOL)).rejects.toMatchObject(notFound);
      expect(p.tertiary_admission_waitlist_positions.findMany).not.toHaveBeenCalled();
    });
    it('lists the case positions', async () => {
      p.tertiary_admission_cases.findFirst.mockResolvedValue({ id: 'c1', status: 'WAITLISTED' });
      p.tertiary_admission_waitlist_positions.findMany.mockResolvedValue([position(1)]);
      const out = await svc.caseWaitlist(actor, 'c1', SCHOOL);
      expect(whereOf(p.tertiary_admission_waitlist_positions.findMany)).toEqual({ ...SCOPE, case_id: 'c1' });
      expect(out).toMatchObject({ case_id: 'c1', school_timezone: 'Africa/Nairobi' });
      expect(out.positions[0]).toMatchObject({ id: 'pos-1', latest_offer: null });
    });
  });

  describe('admissionIdentifier', () => {
    it('hides an enrolment outside the school', async () => {
      await expect(svc.admissionIdentifier(actor, 'e1', SCHOOL)).rejects.toMatchObject(notFound);
      expect(whereOf(p.tertiary_enrolments.findFirst)).toEqual({ id: 'e1', ...SCOPE });
      expect(p.tertiary_admission_identifiers.findFirst).not.toHaveBeenCalled();
    });
    it('is null before allocation', async () => {
      p.tertiary_enrolments.findFirst.mockResolvedValue({ id: 'e1' });
      expect(await svc.admissionIdentifier(actor, 'e1', SCHOOL)).toEqual({
        enrolment_id: 'e1',
        admission_number: null,
        format_version: null,
        allocated_at: null,
      });
    });
    it('returns the allocated number', async () => {
      p.tertiary_enrolments.findFirst.mockResolvedValue({ id: 'e1' });
      p.tertiary_admission_identifiers.findFirst.mockResolvedValue({
        admission_number: 'ADM-1',
        format_version: 2,
        allocated_at: NOW,
      });
      expect(await svc.admissionIdentifier(actor, 'e1', SCHOOL)).toEqual({
        enrolment_id: 'e1',
        admission_number: 'ADM-1',
        format_version: 2,
        allocated_at: NOW.toISOString(),
      });
      expect(whereOf(p.tertiary_admission_identifiers.findFirst)).toEqual({ ...SCOPE, enrolment_id: 'e1' });
    });
  });
});

describe('admission read helpers', () => {
  it('read roles are a deduplicated union and non-empty', () => {
    for (const roles of [CASE_QUEUE_READ_ROLES, OFFER_READ_ROLES, WAITLIST_READ_ROLES, IDENTIFIER_READ_ROLES]) {
      expect(roles.length).toBeGreaterThan(0);
      expect(new Set(roles).size).toBe(roles.length);
    }
    expect(admissionReadRoles()).toEqual([]);
  });
  it('offerExpired: at expiry is expired, no expiry never', () => {
    expect(offerExpired(NOW, NOW)).toBe(true);
    expect(offerExpired(new Date(NOW.getTime() + 1), NOW)).toBe(false);
    expect(offerExpired(null, NOW)).toBe(false);
  });
  it('waitlistHistory drops malformed entries and non-arrays', () => {
    expect(waitlistHistory('x')).toEqual([]);
    expect(waitlistHistory([{ event: 1, at: 'a' }, { event: 'E', at: 2 }])).toEqual([]);
  });
  it('latestOfferByPosition keeps the newest regardless of order', () => {
    const a = { id: 'a', position_id: 'p', state: 's', expires_at: NOW, response_history: [], created_at: new Date(1) };
    const b = { ...a, id: 'b', created_at: new Date(2) };
    expect(latestOfferByPosition([a, b]).get('p')?.id).toBe('b');
    expect(latestOfferByPosition([b, a]).get('p')?.id).toBe('b');
  });
});
