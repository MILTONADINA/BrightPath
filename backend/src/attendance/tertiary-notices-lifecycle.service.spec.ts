import { TertiaryNoticesService } from './tertiary-notices.service';
import { computeTertiaryProjection } from './tertiary-projection.helper';
import { tertiaryRequestDigest } from './tertiary-attendance-decisions.helper';
import {
  actor,
  approvedRule,
  asPrisma,
  COHORT,
  grant,
  INTENT,
  learnerExists,
  LEARNER,
  prismaMock,
  RULE,
  SCHOOL,
  TENANT,
  type PrismaMock,
} from './tertiary-attendance-fixture.spec-helper';

const CAP = 'tertiary.attendance.notice.issue';
const scope = { tenant_id: TENANT, organization_id: SCHOOL };
const OLD = '88888888-8888-4888-8888-888888888888';
const NOTICE_RULE = {
  audiences: ['LEARNER'],
  channels: ['IN_APP'],
  authenticated_channels: ['IN_APP'],
  wording_keys: ['attendance.advisory'],
  locales: ['en'],
};
const noticeRow = (over: Record<string, unknown> = {}) => ({
  id: 'n1',
  learner_id: LEARNER,
  wording_key: 'attendance.advisory',
  locale: 'en',
  state: 'ISSUED',
  corrects_id: null,
  ...over,
});
const dto = (version: string, over: Record<string, unknown> = {}) =>
  ({
    intent_id: INTENT,
    learner_id: LEARNER,
    cohort_id: COHORT,
    projection_version: version,
    policy_rule_id: RULE,
    wording_key: 'attendance.advisory',
    locale: 'en',
    audiences: ['LEARNER'],
    channels: ['IN_APP'],
    carries_sensitive_percentage: false,
    ...over,
  }) as never;

describe('tertiary notice lifecycle', () => {
  let prisma: PrismaMock;
  let service: TertiaryNoticesService;
  const now = new Date('2026-11-10T00:00:00Z');

  beforeEach(() => {
    prisma = prismaMock();
    service = new TertiaryNoticesService(asPrisma(prisma));
    learnerExists(prisma);
  });

  describe('issue', () => {
    it('is denied without the issue capability', async () => {
      grant(prisma);
      await expect(service.issue(actor(), dto('v'), now)).rejects.toMatchObject(
        {
          code: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED',
        },
      );
    });

    it('replays an identical intent without creating a notice, and rejects a changed one', async () => {
      grant(prisma, CAP);
      prisma.attendance_notices.findFirst
        .mockResolvedValueOnce({
          id: 'n1',
          request_digest: tertiaryRequestDigest(dto('v')),
        })
        .mockResolvedValue(noticeRow());
      await expect(
        service.issue(actor(), dto('v'), now),
      ).resolves.toMatchObject({ id: 'n1', is_academic_decision: false });
      expect(prisma.attendance_notices.create).not.toHaveBeenCalled();
      expect(
        prisma.attendance_notices.findFirst.mock.calls[0][0].where,
      ).toEqual({ ...scope, intent_id: INTENT });
      prisma.attendance_notices.findFirst.mockResolvedValueOnce({
        id: 'n1',
        request_digest: 'other',
      });
      await expect(service.issue(actor(), dto('v'), now)).rejects.toMatchObject(
        {
          code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
        },
      );
    });

    it('corrects an issued notice of the same learner: marks it CORRECTED, withdraws its pending deliveries, links the new one', async () => {
      grant(prisma, CAP);
      approvedRule(prisma, { NOTICE: NOTICE_RULE });
      const projection = await computeTertiaryProjection(
        asPrisma(prisma),
        actor(),
        LEARNER,
        COHORT,
      );
      prisma.attendance_notices.create.mockResolvedValue({ id: 'n2' });
      prisma.audit_logs.create.mockResolvedValue({});
      prisma.attendance_notices.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValue(noticeRow({ id: 'n2', corrects_id: OLD }));
      const out = await service.issue(
        actor(),
        dto(projection.projectionVersion, { corrects_id: OLD }),
        now,
      );
      expect(prisma.attendance_notices.updateMany).toHaveBeenCalledWith({
        where: { ...scope, id: OLD, learner_id: LEARNER, state: 'ISSUED' },
        data: { state: 'CORRECTED' },
      });
      expect(
        prisma.attendance_notice_deliveries.updateMany,
      ).toHaveBeenCalledWith({
        where: { ...scope, notice_id: OLD, state: 'PENDING' },
        data: { state: 'WITHDRAWN' },
      });
      expect(
        prisma.attendance_notices.create.mock.calls[0][0].data,
      ).toMatchObject({
        ...scope,
        corrects_id: OLD,
        issued_by: actor().userId,
        state: 'ISSUED',
      });
      const planned = prisma.attendance_notice_deliveries.createMany.mock
        .calls[0][0].data as Array<{ state: string }>;
      expect(
        prisma.audit_logs.create.mock.calls[0][0].data.changes,
      ).toMatchObject({
        corrects_id: OLD,
        denied: planned.filter((p) => p.state === 'DENIED').length,
      });
      expect(out.corrects_id).toBe(OLD);
    });

    it('refuses to correct a notice that is not an issued notice of this learner, creating nothing', async () => {
      grant(prisma, CAP);
      approvedRule(prisma, { NOTICE: NOTICE_RULE });
      const projection = await computeTertiaryProjection(
        asPrisma(prisma),
        actor(),
        LEARNER,
        COHORT,
      );
      prisma.attendance_notices.updateMany.mockResolvedValue({ count: 0 });
      await expect(
        service.issue(
          actor(),
          dto(projection.projectionVersion, { corrects_id: OLD }),
          now,
        ),
      ).rejects.toMatchObject({ code: 'TERTIARY_ATTENDANCE.STATE.CONFLICT' });
      expect(prisma.attendance_notices.create).not.toHaveBeenCalled();
    });

    it('stamps attempted_at only on denied deliveries', async () => {
      grant(prisma, CAP);
      approvedRule(prisma, { NOTICE: NOTICE_RULE });
      const projection = await computeTertiaryProjection(
        asPrisma(prisma),
        actor(),
        LEARNER,
        COHORT,
      );
      prisma.attendance_notices.create.mockResolvedValue({ id: 'n3' });
      prisma.attendance_notices.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValue(noticeRow({ id: 'n3' }));
      await service.issue(
        actor(),
        dto(projection.projectionVersion, {
          audiences: ['LEARNER', 'GUARDIAN'],
        }),
        now,
      );
      const rows = prisma.attendance_notice_deliveries.createMany.mock
        .calls[0][0].data as Array<{
        state: string;
        attempted_at: Date | null;
      }>;
      expect(rows.some((r) => r.state === 'DENIED')).toBe(true);
      for (const r of rows) {
        expect(r.attempted_at).toEqual(r.state === 'DENIED' ? now : null);
      }
    });
  });

  describe('withdraw', () => {
    it('is 404 for an unknown notice and a no-op replay for the same reason', async () => {
      grant(prisma, CAP);
      await expect(
        service.withdraw(
          actor(),
          'n1',
          { intent_id: INTENT, reason: 'r' },
          now,
        ),
      ).rejects.toMatchObject({
        code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
      });
      prisma.attendance_notices.findFirst
        .mockResolvedValueOnce({ state: 'WITHDRAWN', withdrawal_reason: 'r' })
        .mockResolvedValue(noticeRow({ state: 'WITHDRAWN' }));
      await expect(
        service.withdraw(
          actor(),
          'n1',
          { intent_id: INTENT, reason: 'r' },
          now,
        ),
      ).resolves.toMatchObject({
        state: 'WITHDRAWN',
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('refuses to withdraw a notice that is no longer ISSUED (different reason or other state)', async () => {
      grant(prisma, CAP);
      prisma.attendance_notices.findFirst.mockResolvedValue({
        state: 'WITHDRAWN',
        withdrawal_reason: 'other',
      });
      prisma.attendance_notices.updateMany.mockResolvedValue({ count: 0 });
      await expect(
        service.withdraw(
          actor(),
          'n1',
          { intent_id: INTENT, reason: 'r' },
          now,
        ),
      ).rejects.toMatchObject({
        code: 'TERTIARY_ATTENDANCE.STATE.CONFLICT',
      });
      expect(
        prisma.attendance_notice_deliveries.updateMany,
      ).not.toHaveBeenCalled();
    });
  });

  describe('deliveries', () => {
    it('is opaque (404) without the capability and for a notice outside the leaf', async () => {
      grant(prisma);
      await expect(
        service.deliveries(actor(), 'n1', {}, now),
      ).rejects.toMatchObject({
        code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
      });
      grant(prisma, CAP);
      await expect(
        service.deliveries(actor(), 'n1', {}, now),
      ).rejects.toMatchObject({
        code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
      });
    });

    it('pages deliveries scoped to the notice with a keyset cursor and ISO timestamps', async () => {
      grant(prisma, CAP);
      prisma.attendance_notices.findFirst.mockResolvedValue({ id: 'n1' });
      const d = (id: string, at: Date | null) => ({
        id,
        channel: 'IN_APP',
        audience: 'LEARNER',
        state: 'DENIED',
        denial_code: 'x',
        attempted_at: at,
      });
      prisma.attendance_notice_deliveries.findMany.mockResolvedValue([
        d('d3', now),
        d('d2', null),
        d('d1', null),
      ]);
      const out = await service.deliveries(
        actor(),
        'n1',
        { limit: 2, cursor: 'd4' } as never,
        now,
      );
      const arg = prisma.attendance_notice_deliveries.findMany.mock.calls[0][0];
      expect(arg).toMatchObject({
        where: { ...scope, notice_id: 'n1' },
        take: 3,
        cursor: { id: 'd4' },
        skip: 1,
      });
      expect(out.data.map((r) => r.id)).toEqual(['d3', 'd2']);
      expect(out.data[0].attempted_at).toBe(now.toISOString());
      expect(out.data[1].attempted_at).toBeNull();
      expect(out.meta).toEqual({ limit: 2, hasMore: true, nextCursor: 'd2' });
    });

    it('defaults the page size to 25', async () => {
      grant(prisma, CAP);
      prisma.attendance_notices.findFirst.mockResolvedValue({ id: 'n1' });
      await service.deliveries(actor(), 'n1', {}, now);
      expect(
        prisma.attendance_notice_deliveries.findMany.mock.calls[0][0].take,
      ).toBe(26);
    });
  });
});
