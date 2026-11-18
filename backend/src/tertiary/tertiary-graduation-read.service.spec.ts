import { ErrorCode } from '../common/errors/error-codes';
import {
  GRADUATION_HISTORY_MAX,
  certificateReadView,
  rolesForAnyTertiaryCapability,
} from './tertiary-graduation-read.helper';
import { TertiaryGraduationReadService } from './tertiary-graduation-read.service';
import { SCHOOL, SIBLING_SCHOOL, TENANT, actorFor } from './tertiary.spec-helper';

const NOW = new Date('2026-06-15T10:00:00Z');
const LATER = new Date('2026-06-16T10:00:00Z');
const SCOPE = { tenant_id: TENANT, organization_id: SCHOOL };
const notFound = { response: { code: ErrorCode.TERTIARY_NOT_FOUND } };
const Q = { organization_id: SCHOOL };

function prismaMock() {
  const t = () => ({
    findMany: jest.fn().mockResolvedValue([]),
    findFirst: jest.fn().mockResolvedValue(null),
  });
  return {
    organizations: {
      findFirst: jest.fn(async ({ where }) =>
        where.id === SCHOOL && where.tenant_id === TENANT ? { id: SCHOOL } : null,
      ),
    },
    tertiary_awards: t(),
    tertiary_award_classifications: t(),
    tertiary_clearances: t(),
    tertiary_ceremonies: t(),
    tertiary_ceremony_registrations: t(),
    tertiary_ceremony_registration_events: t(),
    tertiary_ceremony_attendance: t(),
    tertiary_certificates: t(),
    tertiary_certificate_events: t(),
    tertiary_alumni_invitations: t(),
  };
}
const argsOf = (fn: jest.Mock, call = 0) => fn.mock.calls[call][0];

const award = (id: string, classification_id: string) => ({
  id,
  classification_id,
  learner_ref: 'L1',
  award_ref: `A-${id}`,
  audience: 'cohort',
  version_no: 1,
  awarded_on: NOW,
  awarded_at: NOW,
  supersedes_id: null,
});
const cert = (id: string) => ({
  id,
  award_id: 'aw-1',
  award_version_no: 1,
  content_sha256: `sha-${id}`,
  issuer_ref: 'ISS',
  supersedes_id: null,
  issued_at: NOW,
});

describe('TertiaryGraduationReadService', () => {
  let p: ReturnType<typeof prismaMock>;
  let svc: TertiaryGraduationReadService;
  const actor = actorFor();
  beforeEach(() => {
    p = prismaMock();
    svc = new TertiaryGraduationReadService(p as never);
  });

  it.each(['awards', 'clearances', 'ceremonies', 'certificates', 'invitations'] as const)(
    '%s denies a school outside the actor scope before any read',
    async (m) => {
      await expect(
        svc[m](actor, { organization_id: SIBLING_SCHOOL } as never),
      ).rejects.toMatchObject(notFound);
      expect(p.organizations.findFirst).not.toHaveBeenCalled();
    },
  );

  describe('awards', () => {
    it('joins the exact classification and the successor', async () => {
      p.tertiary_awards.findMany
        .mockResolvedValueOnce([award('a1', 'cl-1'), award('a2', 'cl-1'), award('a3', 'cl-x')])
        .mockResolvedValueOnce([{ id: 'a9', supersedes_id: 'a1' }, { id: 'a8', supersedes_id: null }]);
      p.tertiary_award_classifications.findMany.mockResolvedValue([
        {
          id: 'cl-1',
          policy_version_id: 'pol',
          scale_version: 's1',
          rounding_version: 'r1',
          repeat_treatment: 'BEST',
          final_score: { toString: () => '71.50' },
          class_code: 'DISTINCTION',
        },
      ]);
      const out = await svc.awards(actor, { ...Q, learner_ref: 'L1', limit: 2 } as never);
      expect(argsOf(p.tertiary_awards.findMany).where).toEqual({ ...SCOPE, learner_ref: 'L1' });
      expect(argsOf(p.tertiary_award_classifications.findMany)).toMatchObject({
        where: { ...SCOPE, id: { in: ['cl-1'] } },
        take: 1,
      });
      expect(argsOf(p.tertiary_awards.findMany, 1)).toMatchObject({
        where: { ...SCOPE, supersedes_id: { in: ['a1', 'a2'] } },
        take: 8,
      });
      expect(out.next_cursor).toBe('a2');
      expect(out.data[0]).toMatchObject({
        id: 'a1',
        awarded_on: '2026-06-15',
        superseded_by_id: 'a9',
        classification: { final_score: '71.50', class_code: 'DISTINCTION' },
      });
      expect(out.data[1].superseded_by_id).toBeNull();
    });

    it('a missing classification projects null; an empty page reads nothing else', async () => {
      p.tertiary_awards.findMany.mockResolvedValueOnce([award('a1', 'gone')]);
      const out = await svc.awards(actor, Q as never);
      expect(out.data[0].classification).toBeNull();
      p.tertiary_awards.findMany.mockReset().mockResolvedValue([]);
      p.tertiary_award_classifications.findMany.mockClear();
      expect(await svc.awards(actor, Q as never)).toEqual({ data: [], next_cursor: null });
      expect(p.tertiary_award_classifications.findMany).not.toHaveBeenCalled();
      expect(p.tertiary_awards.findMany).toHaveBeenCalledTimes(1);
    });
  });

  describe('clearances', () => {
    it('carries the restriction block only for RESTRICTED records', async () => {
      const base = {
        learner_ref: 'L1',
        kind: 'FINANCE',
        policy_version_id: 'pol',
        restriction_scope: 'TRANSCRIPT',
        notice_ref: 'N1',
        version_no: 1,
        supersedes_id: null,
        created_at: NOW,
      };
      p.tertiary_clearances.findMany
        .mockResolvedValueOnce([
          { ...base, id: 'c1', status: 'RESTRICTED', appeal_until: LATER },
          { ...base, id: 'c2', status: 'RESTRICTED', appeal_until: null },
          { ...base, id: 'c3', status: 'CLEARED', appeal_until: null },
        ])
        .mockResolvedValueOnce([{ id: 'c4', supersedes_id: 'c3' }]);
      const out = await svc.clearances(actor, { ...Q, learner_ref: 'L1', kind: 'FINANCE' } as never);
      expect(argsOf(p.tertiary_clearances.findMany).where).toEqual({
        ...SCOPE,
        learner_ref: 'L1',
        kind: 'FINANCE',
      });
      expect(argsOf(p.tertiary_clearances.findMany, 1).where).toEqual({
        ...SCOPE,
        supersedes_id: { in: ['c1', 'c2', 'c3'] },
      });
      expect(out.data[0].restriction).toEqual({
        policy_version_id: 'pol',
        restriction_scope: 'TRANSCRIPT',
        notice_ref: 'N1',
        appeal_until: LATER.toISOString(),
      });
      expect(out.data[1].restriction?.appeal_until).toBeNull();
      expect(out.data[2].restriction).toBeNull();
      expect(out.data[2].superseded_by_id).toBe('c4');
      expect(out.data[0]).not.toHaveProperty('result');
    });

    it('an empty page skips the successor read', async () => {
      expect(await svc.clearances(actor, Q as never)).toEqual({ data: [], next_cursor: null });
      expect(p.tertiary_clearances.findMany).toHaveBeenCalledTimes(1);
    });
  });

  describe('ceremonies', () => {
    const row = {
      id: 'ce1',
      ceremony_key: 'GRAD-26',
      version_no: 1,
      title: 'Graduation',
      audience: 'cohort',
      capacity: 10,
      reserved_count: 2,
      interval_start: NOW,
      interval_end: LATER,
      status: 'published',
    };
    it('defaults to published versions', async () => {
      p.tertiary_ceremonies.findMany.mockResolvedValue([row]);
      const out = await svc.ceremonies(actor, Q as never);
      expect(argsOf(p.tertiary_ceremonies.findMany).where).toEqual({ ...SCOPE, status: 'published' });
      expect(out.data[0]).toEqual({ ...row, interval_start: NOW.toISOString(), interval_end: LATER.toISOString() });
    });
    it('filters by key and explicit status', async () => {
      await svc.ceremonies(actor, { ...Q, status: 'superseded', ceremony_key: 'K' } as never);
      expect(argsOf(p.tertiary_ceremonies.findMany).where).toEqual({
        ...SCOPE,
        status: 'superseded',
        ceremony_key: 'K',
      });
    });
  });

  describe('registrations', () => {
    it('hides a ceremony outside the school', async () => {
      await expect(svc.registrations(actor, 'ce1', Q as never)).rejects.toMatchObject(notFound);
      expect(argsOf(p.tertiary_ceremonies.findFirst).where).toEqual({ id: 'ce1', ...SCOPE });
      expect(p.tertiary_ceremony_registrations.findMany).not.toHaveBeenCalled();
    });

    it('joins sorted events and attendance per registration', async () => {
      p.tertiary_ceremonies.findFirst.mockResolvedValue({ id: 'ce1' });
      p.tertiary_ceremony_registrations.findMany.mockResolvedValue([
        { id: 'r1', ceremony_id: 'ce1', award_id: 'aw', state: 'RESERVED', created_at: NOW },
        { id: 'r2', ceremony_id: 'ce1', award_id: 'aw2', state: 'CANCELLED', created_at: NOW },
      ]);
      p.tertiary_ceremony_registration_events.findMany.mockResolvedValue([
        { id: 'e2', registration_id: 'r1', event: 'CANCELLED', reason: 'x', created_at: LATER },
        { id: 'e1', registration_id: 'r1', event: 'RESERVED', reason: null, created_at: NOW },
      ]);
      p.tertiary_ceremony_attendance.findMany.mockResolvedValue([
        { id: 'v2', registration_id: 'r1', version_no: 2, status: 'ABSENT', correction_reason: 'fix', supersedes_id: 'v1', created_at: LATER },
        { id: 'v1', registration_id: 'r1', version_no: 1, status: 'PRESENT', correction_reason: null, supersedes_id: null, created_at: NOW },
      ]);
      const out = await svc.registrations(actor, 'ce1', { ...Q, state: 'RESERVED' } as never);
      expect(argsOf(p.tertiary_ceremony_registrations.findMany).where).toEqual({
        ...SCOPE,
        ceremony_id: 'ce1',
        state: 'RESERVED',
      });
      expect(argsOf(p.tertiary_ceremony_attendance.findMany).where).toEqual({
        ...SCOPE,
        registration_id: { in: ['r1', 'r2'] },
        ceremony_id: 'ce1',
      });
      expect(out.history_truncated).toBe(false);
      expect(out.data[0].events.map((e) => e.id)).toEqual(['e1', 'e2']);
      expect(out.data[0].attendance.map((v) => v.version_no)).toEqual([1, 2]);
      expect(out.data[1].events).toEqual([]);
      expect(out.data[1].attendance).toEqual([]);
    });

    it('flags truncated history past the bound', async () => {
      p.tertiary_ceremonies.findFirst.mockResolvedValue({ id: 'ce1' });
      p.tertiary_ceremony_registrations.findMany.mockResolvedValue([
        { id: 'r1', ceremony_id: 'ce1', award_id: 'aw', state: 'RESERVED', created_at: NOW },
      ]);
      p.tertiary_ceremony_attendance.findMany.mockResolvedValue(
        Array.from({ length: GRADUATION_HISTORY_MAX + 1 }, (_, i) => ({
          id: `v${i}`, registration_id: 'r1', version_no: i, status: 'PRESENT', correction_reason: null, supersedes_id: null, created_at: NOW,
        })),
      );
      const out = await svc.registrations(actor, 'ce1', Q as never);
      expect(out.history_truncated).toBe(true);
      expect(out.data[0].attendance).toHaveLength(GRADUATION_HISTORY_MAX);
    });

    it('an empty page reads no history', async () => {
      p.tertiary_ceremonies.findFirst.mockResolvedValue({ id: 'ce1' });
      expect(await svc.registrations(actor, 'ce1', Q as never)).toEqual({
        data: [],
        next_cursor: null,
        history_truncated: false,
      });
      expect(p.tertiary_ceremony_registration_events.findMany).not.toHaveBeenCalled();
    });
  });

  describe('certificates', () => {
    it('derives status from revocation and supersession events', async () => {
      p.tertiary_certificates.findMany
        .mockResolvedValueOnce([cert('k1'), cert('k2'), cert('k3')])
        .mockResolvedValueOnce([{ id: 'k4', supersedes_id: 'k2' }]);
      p.tertiary_certificate_events.findMany.mockResolvedValue([
        { certificate_id: 'k1', event: 'SUPERSEDED', reason: null, created_at: NOW },
        { certificate_id: 'k1', event: 'REVOKED', reason: 'fraud', created_at: LATER },
        { certificate_id: 'k2', event: 'SUPERSEDED', reason: null, created_at: NOW },
      ]);
      const out = await svc.certificates(actor, { ...Q, award_id: 'aw-1' } as never);
      expect(argsOf(p.tertiary_certificates.findMany).where).toEqual({ ...SCOPE, award_id: 'aw-1' });
      expect(argsOf(p.tertiary_certificate_events.findMany).where).toEqual({
        ...SCOPE,
        certificate_id: { in: ['k1', 'k2', 'k3'] },
        event: { in: ['REVOKED', 'SUPERSEDED'] },
      });
      expect(out.data.map((c) => c.status)).toEqual(['REVOKED', 'SUPERSEDED', 'ISSUED']);
      expect(out.data[0]).toMatchObject({ revoked_at: LATER.toISOString(), revocation_reason: 'fraud' });
      expect(out.data[1]).toMatchObject({ superseded_by_id: 'k4', revoked_at: null, revocation_reason: null });
      expect(out.data[0]).not.toHaveProperty('signature');
      expect(out.history_truncated).toBe(false);
    });

    it('an empty page reads no events; overflow is flagged', async () => {
      expect(await svc.certificates(actor, Q as never)).toEqual({ data: [], next_cursor: null, history_truncated: false });
      expect(p.tertiary_certificate_events.findMany).not.toHaveBeenCalled();
      p.tertiary_certificates.findMany.mockResolvedValueOnce([cert('k1')]).mockResolvedValueOnce([]);
      p.tertiary_certificate_events.findMany.mockResolvedValue(
        Array.from({ length: GRADUATION_HISTORY_MAX + 1 }, () => ({ certificate_id: 'other', event: 'REVOKED', reason: null, created_at: NOW })),
      );
      const out = await svc.certificates(actor, Q as never);
      expect(out.history_truncated).toBe(true);
      expect(out.data[0].status).toBe('ISSUED');
    });
  });

  describe('invitations', () => {
    it('lists state only, filtered by award and state', async () => {
      p.tertiary_alumni_invitations.findMany.mockResolvedValue([
        { id: 'i1', award_id: 'aw', purpose: 'ALUMNI', recipient_kind: 'GRADUATE', channel: 'EMAIL', state: 'SENT', expires_at: LATER, state_changed_at: NOW },
      ]);
      const out = await svc.invitations(actor, { ...Q, award_id: 'aw', state: 'SENT' } as never);
      expect(argsOf(p.tertiary_alumni_invitations.findMany).where).toEqual({ ...SCOPE, award_id: 'aw', state: 'SENT' });
      expect(out.data[0]).toEqual({
        id: 'i1', award_id: 'aw', purpose: 'ALUMNI', recipient_kind: 'GRADUATE', channel: 'EMAIL', state: 'SENT',
        expires_at: LATER.toISOString(), state_changed_at: NOW.toISOString(),
      });
      expect(out.data[0]).not.toHaveProperty('recipient_ref');
    });
    it('no filters keep only the scope', async () => {
      await svc.invitations(actor, Q as never);
      expect(argsOf(p.tertiary_alumni_invitations.findMany).where).toEqual(SCOPE);
    });
  });

  it('read roles: deny-by-default with no capability', () => {
    expect(rolesForAnyTertiaryCapability()).toEqual([]);
    expect(certificateReadView(cert('z'), [], new Map()).status).toBe('ISSUED');
  });
});
