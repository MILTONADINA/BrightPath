import { TertiaryGraduationReadService } from './tertiary-graduation-read.service';
import {
  GRADUATION_HISTORY_MAX,
  rolesForAnyTertiaryCapability,
} from './tertiary-graduation-read.helper';
import type { TertiaryActor } from './tertiary-scope.helper';
import { SCHOOL, SIBLING_SCHOOL, TENANT, ACTOR } from './tertiary.spec-helper';

const D = (s: string) => new Date(s);
const SCOPE = { tenant_id: TENANT, organization_id: SCHOOL };

const actor: TertiaryActor = {
  tenantId: TENANT,
  actorId: ACTOR,
  scope: { tenantWide: false, organizationIds: [SCHOOL] },
};

function make() {
  const m = (): jest.Mock => jest.fn().mockResolvedValue([]);
  const prisma = {
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: SCHOOL }) },
    tertiary_awards: { findMany: m() },
    tertiary_award_classifications: { findMany: m() },
    tertiary_clearances: { findMany: m() },
    tertiary_ceremonies: { findMany: m(), findFirst: jest.fn() },
    tertiary_ceremony_registrations: { findMany: m() },
    tertiary_ceremony_registration_events: { findMany: m() },
    tertiary_ceremony_attendance: { findMany: m() },
    tertiary_certificates: { findMany: m() },
    tertiary_certificate_events: { findMany: m() },
    tertiary_alumni_invitations: { findMany: m() },
  };
  const service = new TertiaryGraduationReadService(prisma as never);
  return { prisma, service };
}

describe('TertiaryGraduationReadService', () => {
  it('refuses a school outside the actor scope with the opaque not-found', async () => {
    const { prisma, service } = make();
    await expect(
      service.awards(actor, { organization_id: SIBLING_SCHOOL } as never),
    ).rejects.toMatchObject({ message: 'School not found' });
    expect(prisma.tertiary_awards.findMany).not.toHaveBeenCalled();
  });

  it('refuses a school absent from the tenant', async () => {
    const { prisma, service } = make();
    prisma.organizations.findFirst.mockResolvedValue(null);
    await expect(
      service.clearances(actor, { organization_id: SCHOOL } as never),
    ).rejects.toMatchObject({ message: 'School not found' });
    expect(prisma.organizations.findFirst).toHaveBeenCalledWith({
      where: { id: SCHOOL, tenant_id: TENANT },
      select: { id: true },
    });
  });

  describe('awards', () => {
    it('joins classifications, successors and scopes every query', async () => {
      const { prisma, service } = make();
      prisma.tertiary_awards.findMany
        .mockResolvedValueOnce([
          {
            id: 'a1',
            classification_id: 'c1',
            learner_ref: 'L1',
            award_ref: 'AW',
            audience: 'public',
            version_no: 1,
            awarded_on: D('2026-01-02T10:00:00Z'),
            awarded_at: D('2026-01-02T10:00:00Z'),
            supersedes_id: null,
          },
          {
            id: 'a2',
            classification_id: 'missing',
            learner_ref: 'L1',
            award_ref: 'AW',
            audience: 'public',
            version_no: 2,
            awarded_on: D('2026-02-02T00:00:00Z'),
            awarded_at: D('2026-02-02T00:00:00Z'),
            supersedes_id: 'a1',
          },
        ])
        .mockResolvedValueOnce([{ id: 'a2', supersedes_id: 'a1' }]);
      prisma.tertiary_award_classifications.findMany.mockResolvedValue([
        {
          id: 'c1',
          policy_version_id: 'p1',
          scale_version: 's',
          rounding_version: 'r',
          repeat_treatment: 'latest',
          final_score: { toString: () => '65.5' },
          class_code: 'MERIT',
        },
      ]);
      const page = await service.awards(actor, {
        organization_id: SCHOOL,
        learner_ref: 'L1',
        limit: 10,
      } as never);
      expect(page.next_cursor).toBeNull();
      expect(page.data[0]).toMatchObject({
        id: 'a1',
        awarded_on: '2026-01-02',
        superseded_by_id: 'a2',
        classification: { id: 'c1', final_score: '65.5', class_code: 'MERIT' },
      });
      expect(page.data[1]).toMatchObject({
        superseded_by_id: null,
        classification: null,
      });
      expect(prisma.tertiary_awards.findMany.mock.calls[0][0].where).toEqual({
        ...SCOPE,
        learner_ref: 'L1',
      });
      expect(
        prisma.tertiary_award_classifications.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { ...SCOPE, id: { in: ['c1', 'missing'] } },
          take: 2,
        }),
      );
      expect(prisma.tertiary_awards.findMany.mock.calls[1][0]).toMatchObject({
        where: { ...SCOPE, supersedes_id: { in: ['a1', 'a2'] } },
        take: 8,
      });
    });

    it('skips secondary reads for an empty page', async () => {
      const { prisma, service } = make();
      const page = await service.awards(actor, {
        organization_id: SCHOOL,
      } as never);
      expect(page).toEqual({ data: [], next_cursor: null });
      expect(
        prisma.tertiary_award_classifications.findMany,
      ).not.toHaveBeenCalled();
      expect(prisma.tertiary_awards.findMany).toHaveBeenCalledTimes(1);
      expect(prisma.tertiary_awards.findMany.mock.calls[0][0].where).toEqual(
        SCOPE,
      );
    });
  });

  describe('clearances', () => {
    const row = (id: string, status: string, sup: string | null = null) => ({
      id,
      learner_ref: 'L',
      kind: 'debt',
      status,
      policy_version_id: 'pv',
      restriction_scope: 'ceremony-only',
      notice_ref: 'N',
      appeal_until: status === 'RESTRICTED' ? D('2026-03-01T00:00:00Z') : null,
      version_no: 1,
      supersedes_id: sup,
      created_at: D('2026-01-01T00:00:00Z'),
    });

    it('exposes restriction only for RESTRICTED rows and filters kind', async () => {
      const { prisma, service } = make();
      prisma.tertiary_clearances.findMany
        .mockResolvedValueOnce([row('k1', 'RESTRICTED'), row('k2', 'CLEARED')])
        .mockResolvedValueOnce([{ id: 'k2', supersedes_id: 'k1' }]);
      const page = await service.clearances(actor, {
        organization_id: SCHOOL,
        kind: 'debt',
        learner_ref: 'L',
      } as never);
      expect(page.data[0].restriction).toEqual({
        policy_version_id: 'pv',
        restriction_scope: 'ceremony-only',
        notice_ref: 'N',
        appeal_until: '2026-03-01T00:00:00.000Z',
      });
      expect(page.data[0].superseded_by_id).toBe('k2');
      expect(page.data[1].restriction).toBeNull();
      expect(
        prisma.tertiary_clearances.findMany.mock.calls[0][0].where,
      ).toEqual({ ...SCOPE, learner_ref: 'L', kind: 'debt' });
    });

    it('returns an empty page without a successor lookup', async () => {
      const { prisma, service } = make();
      await service.clearances(actor, { organization_id: SCHOOL } as never);
      expect(prisma.tertiary_clearances.findMany).toHaveBeenCalledTimes(1);
    });

    it('renders a RESTRICTED row with no appeal date as null', async () => {
      const { prisma, service } = make();
      const r = { ...row('k1', 'RESTRICTED'), appeal_until: null };
      prisma.tertiary_clearances.findMany
        .mockResolvedValueOnce([r])
        .mockResolvedValueOnce([]);
      const page = await service.clearances(actor, {
        organization_id: SCHOOL,
      } as never);
      expect(page.data[0].restriction?.appeal_until).toBeNull();
    });
  });

  describe('ceremonies', () => {
    const ceremony = {
      id: 'ce1',
      ceremony_key: 'K',
      version_no: 1,
      title: 'T',
      audience: 'all',
      capacity: 10,
      reserved_count: 2,
      interval_start: D('2026-05-01T08:00:00Z'),
      interval_end: D('2026-05-01T12:00:00Z'),
      status: 'published',
    };

    it('defaults to published and maps the view', async () => {
      const { prisma, service } = make();
      prisma.tertiary_ceremonies.findMany.mockResolvedValue([ceremony]);
      const page = await service.ceremonies(actor, {
        organization_id: SCHOOL,
      } as never);
      expect(
        prisma.tertiary_ceremonies.findMany.mock.calls[0][0].where,
      ).toEqual({ ...SCOPE, status: 'published' });
      expect(page.data[0]).toMatchObject({
        id: 'ce1',
        interval_start: '2026-05-01T08:00:00.000Z',
        reserved_count: 2,
      });
    });

    it('honours status, ceremony_key and cursor, and pages with next_cursor', async () => {
      const { prisma, service } = make();
      prisma.tertiary_ceremonies.findMany.mockResolvedValue([
        ceremony,
        { ...ceremony, id: 'ce2' },
      ]);
      const page = await service.ceremonies(actor, {
        organization_id: SCHOOL,
        status: 'superseded',
        ceremony_key: 'K',
        limit: 1,
        after: 'ce0',
      } as never);
      const call = prisma.tertiary_ceremonies.findMany.mock.calls[0][0];
      expect(call.where).toEqual({
        ...SCOPE,
        status: 'superseded',
        ceremony_key: 'K',
      });
      expect(call.cursor).toEqual({ id: 'ce0' });
      expect(call.take).toBe(2);
      expect(page.data).toHaveLength(1);
      expect(page.next_cursor).toBe('ce1');
    });
  });

  describe('registrations', () => {
    const reg = (id: string) => ({
      id,
      ceremony_id: 'ce1',
      award_id: 'aw',
      state: 'RESERVED',
      created_at: D('2026-01-01T00:00:00Z'),
    });

    it('answers not-found when the ceremony is not in the school', async () => {
      const { prisma, service } = make();
      prisma.tertiary_ceremonies.findFirst.mockResolvedValue(null);
      await expect(
        service.registrations(actor, 'ce1', {
          organization_id: SCHOOL,
        } as never),
      ).rejects.toMatchObject({ message: 'Ceremony not found' });
      expect(prisma.tertiary_ceremonies.findFirst).toHaveBeenCalledWith({
        where: { id: 'ce1', ...SCOPE },
        select: { id: true },
      });
      expect(
        prisma.tertiary_ceremony_registrations.findMany,
      ).not.toHaveBeenCalled();
    });

    it('returns an empty untruncated page without history reads', async () => {
      const { prisma, service } = make();
      prisma.tertiary_ceremonies.findFirst.mockResolvedValue({ id: 'ce1' });
      const page = await service.registrations(actor, 'ce1', {
        organization_id: SCHOOL,
        state: 'RESERVED',
      } as never);
      expect(page).toEqual({
        data: [],
        next_cursor: null,
        history_truncated: false,
      });
      expect(
        prisma.tertiary_ceremony_registrations.findMany.mock.calls[0][0].where,
      ).toEqual({ ...SCOPE, ceremony_id: 'ce1', state: 'RESERVED' });
      expect(
        prisma.tertiary_ceremony_registration_events.findMany,
      ).not.toHaveBeenCalled();
    });

    it('attaches sorted per-registration events and attendance', async () => {
      const { prisma, service } = make();
      prisma.tertiary_ceremonies.findFirst.mockResolvedValue({ id: 'ce1' });
      prisma.tertiary_ceremony_registrations.findMany.mockResolvedValue([
        reg('r1'),
        reg('r2'),
      ]);
      prisma.tertiary_ceremony_registration_events.findMany.mockResolvedValue([
        {
          id: 'e2',
          registration_id: 'r1',
          event: 'LATE',
          reason: null,
          created_at: D('2026-01-03T00:00:00Z'),
        },
        {
          id: 'e1',
          registration_id: 'r1',
          event: 'EARLY',
          reason: 'x',
          created_at: D('2026-01-02T00:00:00Z'),
        },
        {
          id: 'e3',
          registration_id: 'r2',
          event: 'OTHER',
          reason: null,
          created_at: D('2026-01-02T00:00:00Z'),
        },
      ]);
      prisma.tertiary_ceremony_attendance.findMany.mockResolvedValue([
        {
          id: 'at2',
          registration_id: 'r1',
          version_no: 2,
          status: 'PRESENT',
          correction_reason: 'fix',
          supersedes_id: 'at1',
          created_at: D('2026-02-02T00:00:00Z'),
        },
        {
          id: 'at1',
          registration_id: 'r1',
          version_no: 1,
          status: 'ABSENT',
          correction_reason: null,
          supersedes_id: null,
          created_at: D('2026-02-01T00:00:00Z'),
        },
      ]);
      const page = await service.registrations(actor, 'ce1', {
        organization_id: SCHOOL,
      } as never);
      expect(page.history_truncated).toBe(false);
      expect(page.data[0].events.map((e) => e.id)).toEqual(['e1', 'e2']);
      expect(page.data[0].attendance.map((a) => a.version_no)).toEqual([1, 2]);
      expect(page.data[1].events.map((e) => e.id)).toEqual(['e3']);
      expect(page.data[1].attendance).toEqual([]);
      expect(
        prisma.tertiary_ceremony_attendance.findMany.mock.calls[0][0].where,
      ).toEqual({
        ...SCOPE,
        registration_id: { in: ['r1', 'r2'] },
        ceremony_id: 'ce1',
      });
    });

    it('flags truncation when history exceeds the bound', async () => {
      const { prisma, service } = make();
      prisma.tertiary_ceremonies.findFirst.mockResolvedValue({ id: 'ce1' });
      prisma.tertiary_ceremony_registrations.findMany.mockResolvedValue([
        reg('r1'),
      ]);
      prisma.tertiary_ceremony_registration_events.findMany.mockResolvedValue(
        Array.from({ length: GRADUATION_HISTORY_MAX + 1 }, (_, i) => ({
          id: `e${i}`,
          registration_id: 'r1',
          event: 'E',
          reason: null,
          created_at: D('2026-01-02T00:00:00Z'),
        })),
      );
      const page = await service.registrations(actor, 'ce1', {
        organization_id: SCHOOL,
      } as never);
      expect(page.history_truncated).toBe(true);
      expect(page.data[0].events).toHaveLength(GRADUATION_HISTORY_MAX);
    });

    it('flags truncation when only attendance exceeds the bound', async () => {
      const { prisma, service } = make();
      prisma.tertiary_ceremonies.findFirst.mockResolvedValue({ id: 'ce1' });
      prisma.tertiary_ceremony_registrations.findMany.mockResolvedValue([
        reg('r1'),
      ]);
      prisma.tertiary_ceremony_attendance.findMany.mockResolvedValue(
        Array.from({ length: GRADUATION_HISTORY_MAX + 1 }, (_, i) => ({
          id: `a${i}`,
          registration_id: 'r1',
          version_no: i,
          status: 'PRESENT',
          correction_reason: null,
          supersedes_id: null,
          created_at: D('2026-01-02T00:00:00Z'),
        })),
      );
      const page = await service.registrations(actor, 'ce1', {
        organization_id: SCHOOL,
      } as never);
      expect(page.history_truncated).toBe(true);
    });
  });

  describe('certificates', () => {
    const cert = (id: string, sup: string | null = null) => ({
      id,
      award_id: 'aw',
      award_version_no: 1,
      content_sha256: 'h',
      issuer_ref: 'iss',
      supersedes_id: sup,
      issued_at: D('2026-01-01T00:00:00Z'),
    });

    it('is empty without event reads', async () => {
      const { prisma, service } = make();
      const page = await service.certificates(actor, {
        organization_id: SCHOOL,
        award_id: 'aw',
      } as never);
      expect(page).toEqual({
        data: [],
        next_cursor: null,
        history_truncated: false,
      });
      expect(
        prisma.tertiary_certificates.findMany.mock.calls[0][0].where,
      ).toEqual({ ...SCOPE, award_id: 'aw' });
      expect(
        prisma.tertiary_certificate_events.findMany,
      ).not.toHaveBeenCalled();
    });

    it('ranks revocation over supersession and links successors', async () => {
      const { prisma, service } = make();
      prisma.tertiary_certificates.findMany
        .mockResolvedValueOnce([cert('c1'), cert('c2'), cert('c3')])
        .mockResolvedValueOnce([{ id: 'c2', supersedes_id: 'c1' }]);
      prisma.tertiary_certificate_events.findMany.mockResolvedValue([
        {
          certificate_id: 'c1',
          event: 'SUPERSEDED',
          reason: null,
          created_at: D('2026-02-01T00:00:00Z'),
        },
        {
          certificate_id: 'c1',
          event: 'REVOKED',
          reason: 'fraud',
          created_at: D('2026-02-02T00:00:00Z'),
        },
        {
          certificate_id: 'c2',
          event: 'SUPERSEDED',
          reason: null,
          created_at: D('2026-02-03T00:00:00Z'),
        },
      ]);
      const page = await service.certificates(actor, {
        organization_id: SCHOOL,
      } as never);
      const [c1, c2, c3] = page.data;
      expect(c1).toMatchObject({
        status: 'REVOKED',
        revoked_at: '2026-02-02T00:00:00.000Z',
        revocation_reason: 'fraud',
        superseded_by_id: 'c2',
      });
      expect(c2).toMatchObject({ status: 'SUPERSEDED', revoked_at: null });
      expect(c3).toMatchObject({
        status: 'ISSUED',
        revocation_reason: null,
        superseded_by_id: null,
      });
      expect(page.history_truncated).toBe(false);
      expect(c1).not.toHaveProperty('signature');
      expect(
        prisma.tertiary_certificate_events.findMany.mock.calls[0][0].where,
      ).toEqual({
        ...SCOPE,
        certificate_id: { in: ['c1', 'c2', 'c3'] },
        event: { in: ['REVOKED', 'SUPERSEDED'] },
      });
    });

    it('flags truncated certificate history', async () => {
      const { prisma, service } = make();
      prisma.tertiary_certificates.findMany.mockResolvedValue([cert('c1')]);
      prisma.tertiary_certificate_events.findMany.mockResolvedValue(
        Array.from({ length: GRADUATION_HISTORY_MAX + 1 }, () => ({
          certificate_id: 'c1',
          event: 'SUPERSEDED',
          reason: null,
          created_at: D('2026-02-03T00:00:00Z'),
        })),
      );
      const page = await service.certificates(actor, {
        organization_id: SCHOOL,
      } as never);
      expect(page.history_truncated).toBe(true);
    });
  });

  describe('invitations', () => {
    it('lists scoped invitation state without recipient reference', async () => {
      const { prisma, service } = make();
      prisma.tertiary_alumni_invitations.findMany.mockResolvedValue([
        {
          id: 'i1',
          award_id: 'aw',
          purpose: 'alumni',
          recipient_kind: 'learner',
          channel: 'email',
          state: 'SENT',
          expires_at: D('2026-06-01T00:00:00Z'),
          state_changed_at: D('2026-05-01T00:00:00Z'),
        },
      ]);
      const page = await service.invitations(actor, {
        organization_id: SCHOOL,
        award_id: 'aw',
        state: 'SENT',
      } as never);
      expect(page.data[0]).toMatchObject({
        id: 'i1',
        expires_at: '2026-06-01T00:00:00.000Z',
      });
      expect(page.data[0]).not.toHaveProperty('recipient_ref');
      expect(
        prisma.tertiary_alumni_invitations.findMany.mock.calls[0][0].where,
      ).toEqual({ ...SCOPE, award_id: 'aw', state: 'SENT' });
    });

    it('applies no optional filters when absent', async () => {
      const { prisma, service } = make();
      await service.invitations(actor, { organization_id: SCHOOL } as never);
      expect(
        prisma.tertiary_alumni_invitations.findMany.mock.calls[0][0].where,
      ).toEqual(SCOPE);
    });
  });

  describe('rolesForAnyTertiaryCapability', () => {
    it('returns no role for no capability (deny by default)', () => {
      expect(rolesForAnyTertiaryCapability()).toEqual([]);
    });
  });
});
