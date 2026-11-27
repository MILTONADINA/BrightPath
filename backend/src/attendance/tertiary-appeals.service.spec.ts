import { Prisma } from '@prisma/client';
import { TertiaryAppealsService } from './tertiary-appeals.service';
import {
  actor,
  asPrisma,
  grant,
  INTENT,
  LEARNER,
  prismaMock,
  SCHOOL,
  TENANT,
  type PrismaMock,
} from './tertiary-attendance-fixture.spec-helper';
import { tertiaryRequestDigest } from './tertiary-attendance-decisions.helper';

const FILER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const DECIDER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const REVIEWER = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const TARGET = '88888888-8888-4888-8888-888888888888';
const APPEAL = '99999999-9999-4999-8999-999999999999';
const scope = { tenant_id: TENANT, organization_id: SCHOOL };

const fileDto = (over: Record<string, unknown> = {}) => ({
  intent_id: INTENT,
  target_kind: 'ELIGIBILITY_DECISION' as const,
  target_id: TARGET,
  base_version: 2,
  reasons: 'wrong register',
  ...over,
});
const decideDto = (over: Record<string, unknown> = {}) => ({
  intent_id: INTENT,
  outcome: 'UPHELD' as const,
  base_version: 0,
  reasons: 'evidence accepted',
  ...over,
});
const appealRow = (over: Record<string, unknown> = {}) => ({
  id: APPEAL,
  target_kind: 'ELIGIBILITY_DECISION',
  target_id: TARGET,
  target_decided_by: DECIDER,
  learner_id: LEARNER,
  filed_by: FILER,
  status: 'OPEN',
  base_version: 2,
  ...over,
});
const uniqueError = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });

describe('feature 86 appeals', () => {
  let prisma: PrismaMock;
  let service: TertiaryAppealsService;
  const now = new Date('2026-11-10T00:00:00Z');

  beforeEach(() => {
    prisma = prismaMock();
    service = new TertiaryAppealsService(asPrisma(prisma));
  });

  describe('file', () => {
    const eligibility = () =>
      prisma.attendance_eligibility_decisions.findFirst.mockResolvedValue({
        learner_id: LEARNER,
        decided_by: DECIDER,
        version_no: 2,
      });

    it('denies a filer without the appeal.file capability and touches no data', async () => {
      grant(prisma);
      await expect(
        service.file(actor(FILER), fileDto(), now),
      ).rejects.toMatchObject({
        code: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED',
      });
      expect(
        prisma.attendance_decision_appeals.findFirst,
      ).not.toHaveBeenCalled();
      expect(prisma.attendance_decision_appeals.create).not.toHaveBeenCalled();
    });

    it('creates an OPEN appeal scoped to tenant and leaf, audits it, and returns the view', async () => {
      grant(prisma, 'tertiary.attendance.appeal.file');
      eligibility();
      prisma.attendance_decision_appeals.create.mockResolvedValue({
        id: APPEAL,
      });
      prisma.attendance_decision_appeals.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(appealRow());
      prisma.attendance_decision_appeal_outcomes.findFirst.mockResolvedValue(
        null,
      );
      prisma.audit_logs.create.mockResolvedValue({});

      const view = await service.file(actor(FILER), fileDto(), now);

      expect(
        prisma.attendance_eligibility_decisions.findFirst,
      ).toHaveBeenCalledWith(
        expect.objectContaining({ where: { ...scope, id: TARGET } }),
      );
      const data =
        prisma.attendance_decision_appeals.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        ...scope,
        filed_by: FILER,
        target_decided_by: DECIDER,
        learner_id: LEARNER,
        status: 'OPEN',
        base_version: 2,
        request_digest: tertiaryRequestDigest(fileDto()),
      });
      expect(prisma.audit_logs.create.mock.calls[0][0].data).toMatchObject({
        tenant_id: TENANT,
        school_id: SCHOOL,
        user_id: FILER,
        action: 'tertiary.appeal.file',
        resource_id: APPEAL,
      });
      expect(view).toMatchObject({
        id: APPEAL,
        status: 'OPEN',
        outcome: null,
        outcome_version: 0,
      });
    });

    it('replays an identical intent without creating a second appeal', async () => {
      grant(prisma, 'tertiary.attendance.appeal.file');
      prisma.attendance_decision_appeals.findFirst
        .mockResolvedValueOnce({
          ...appealRow(),
          request_digest: tertiaryRequestDigest(fileDto()),
        })
        .mockResolvedValueOnce(appealRow());
      const view = await service.file(actor(FILER), fileDto(), now);
      expect(view.id).toBe(APPEAL);
      expect(prisma.attendance_decision_appeals.create).not.toHaveBeenCalled();
      expect(
        prisma.attendance_decision_appeals.findFirst.mock.calls[0][0].where,
      ).toEqual({
        ...scope,
        intent_id: INTENT,
      });
    });

    it('rejects an intent reused with a different request', async () => {
      grant(prisma, 'tertiary.attendance.appeal.file');
      prisma.attendance_decision_appeals.findFirst.mockResolvedValueOnce({
        ...appealRow(),
        request_digest: 'other',
      });
      await expect(
        service.file(actor(FILER), fileDto(), now),
      ).rejects.toMatchObject({
        code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      });
    });

    it('rejects a stale base version and reports the current one', async () => {
      grant(prisma, 'tertiary.attendance.appeal.file');
      eligibility();
      await expect(
        service.file(actor(FILER), fileDto({ base_version: 1 }), now),
      ).rejects.toMatchObject({
        code: 'TERTIARY_ATTENDANCE.BASE.STALE',
        details: { current_version: 2 },
      });
      expect(prisma.attendance_decision_appeals.create).not.toHaveBeenCalled();
    });

    it('is opaque (404) for an unknown target in this leaf', async () => {
      grant(prisma, 'tertiary.attendance.appeal.file');
      await expect(
        service.file(actor(FILER), fileDto(), now),
      ).rejects.toMatchObject({
        code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
      });
    });

    it('is 404 when the created appeal cannot be read back in scope', async () => {
      grant(prisma, 'tertiary.attendance.appeal.file');
      eligibility();
      prisma.attendance_decision_appeals.create.mockResolvedValue({
        id: APPEAL,
      });
      await expect(
        service.file(actor(FILER), fileDto(), now),
      ).rejects.toMatchObject({
        code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
      });
    });
  });

  describe('decide', () => {
    const open = () => {
      grant(prisma, 'tertiary.attendance.appeal.review');
      prisma.attendance_decision_appeals.findFirst.mockResolvedValue(
        appealRow(),
      );
    };

    it('denies a reviewer without the review capability', async () => {
      grant(prisma);
      await expect(
        service.decide(actor(REVIEWER), APPEAL, decideDto(), now),
      ).rejects.toMatchObject({
        code: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED',
      });
    });

    it('is 404 for an appeal outside the actor tenant and leaf', async () => {
      grant(prisma, 'tertiary.attendance.appeal.review');
      await expect(
        service.decide(actor(REVIEWER), APPEAL, decideDto(), now),
      ).rejects.toMatchObject({
        code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
      });
      expect(prisma.attendance_decision_appeals.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { ...scope, id: APPEAL } }),
      );
    });

    it.each([
      ['the original decider', DECIDER],
      ['the filer', FILER],
    ])('refuses review by %s (separation of duties)', async (_n, who) => {
      open();
      await expect(
        service.decide(actor(who), APPEAL, decideDto(), now),
      ).rejects.toMatchObject({
        code: 'TERTIARY_ATTENDANCE.SEPARATION_OF_DUTIES.VIOLATED',
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('appends outcome version base+1, closes the appeal only if OPEN, and audits', async () => {
      open();
      prisma.attendance_decision_appeal_outcomes.findFirst
        .mockResolvedValueOnce(null) // replay
        .mockResolvedValueOnce(null) // head in tx
        .mockResolvedValueOnce({ outcome: 'UPHELD', version_no: 1 }); // view
      prisma.attendance_decision_appeal_outcomes.create.mockResolvedValue({
        id: 'out-1',
      });
      prisma.audit_logs.create.mockResolvedValue({});

      const view = await service.decide(
        actor(REVIEWER),
        APPEAL,
        decideDto(),
        now,
      );

      expect(
        prisma.attendance_decision_appeal_outcomes.create.mock.calls[0][0].data,
      ).toMatchObject({
        ...scope,
        appeal_id: APPEAL,
        version_no: 1,
        reviewer_id: REVIEWER,
        target_decided_by: DECIDER,
        outcome: 'UPHELD',
      });
      expect(
        prisma.attendance_decision_appeals.updateMany,
      ).toHaveBeenCalledWith({
        where: { ...scope, id: APPEAL, status: 'OPEN' },
        data: { status: 'DECIDED' },
      });
      expect(
        prisma.audit_logs.create.mock.calls[0][0].data.changes,
      ).toMatchObject({
        outcome: 'UPHELD',
        outcome_id: 'out-1',
        version_no: 1,
      });
      expect(view).toMatchObject({ outcome: 'UPHELD', outcome_version: 1 });
    });

    it('replays an identical outcome intent without a new version', async () => {
      open();
      prisma.attendance_decision_appeal_outcomes.findFirst
        .mockResolvedValueOnce({
          id: 'out-1',
          request_digest: tertiaryRequestDigest({ id: APPEAL, ...decideDto() }),
        })
        .mockResolvedValueOnce(null);
      await service.decide(actor(REVIEWER), APPEAL, decideDto(), now);
      expect(
        prisma.attendance_decision_appeal_outcomes.create,
      ).not.toHaveBeenCalled();
      expect(
        prisma.attendance_decision_appeal_outcomes.findFirst.mock.calls[0][0]
          .where,
      ).toEqual({
        ...scope,
        intent_id: INTENT,
      });
    });

    it('rejects an outcome intent reused with a different body', async () => {
      open();
      prisma.attendance_decision_appeal_outcomes.findFirst.mockResolvedValueOnce(
        {
          id: 'out-1',
          request_digest: 'other',
        },
      );
      await expect(
        service.decide(actor(REVIEWER), APPEAL, decideDto(), now),
      ).rejects.toMatchObject({
        code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      });
    });

    it('rejects a stale outcome base version with the current head', async () => {
      open();
      prisma.attendance_decision_appeal_outcomes.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ version_no: 3 });
      await expect(
        service.decide(
          actor(REVIEWER),
          APPEAL,
          decideDto({ base_version: 1 }),
          now,
        ),
      ).rejects.toMatchObject({
        code: 'TERTIARY_ATTENDANCE.BASE.STALE',
        details: { current_version: 3 },
      });
      expect(
        prisma.attendance_decision_appeal_outcomes.create,
      ).not.toHaveBeenCalled();
    });

    it('maps a concurrent unique-key race to a state conflict and rethrows other errors', async () => {
      open();
      prisma.attendance_decision_appeal_outcomes.findFirst.mockResolvedValue(
        null,
      );
      prisma.attendance_decision_appeal_outcomes.create.mockRejectedValueOnce(
        uniqueError(),
      );
      await expect(
        service.decide(actor(REVIEWER), APPEAL, decideDto(), now),
      ).rejects.toMatchObject({
        code: 'TERTIARY_ATTENDANCE.STATE.CONFLICT',
      });
      prisma.attendance_decision_appeal_outcomes.create.mockRejectedValueOnce(
        new Error('boom'),
      );
      await expect(
        service.decide(actor(REVIEWER), APPEAL, decideDto(), now),
      ).rejects.toThrow('boom');
    });
  });
});
