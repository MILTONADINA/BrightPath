import { Prisma } from '@prisma/client';
import { TertiaryExcusesService } from './tertiary-excuses.service';
import { tertiaryRequestDigest } from './tertiary-attendance-decisions.helper';
import {
  actor,
  approvedRule,
  asPrisma,
  grant,
  INTENT,
  learnerExists,
  LEARNER,
  prismaMock,
  RULE,
  type PrismaMock,
} from './tertiary-attendance-fixture.spec-helper';

const SESSION = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const EXCUSE_RULE = {
  reason_categories: ['MEDICAL'],
  denominator_effects: ['EXCLUDED'],
  minimum_evidence_required: false,
};
const excuseRow = {
  id: 'excuse-1',
  session_id: SESSION,
  learner_id: LEARNER,
  outcome: 'REQUESTED',
  denominator_effect: null,
};
const requestDto = {
  intent_id: INTENT,
  session_id: SESSION,
  learner_id: LEARNER,
  policy_rule_id: RULE,
  reason_category: 'MEDICAL',
};
const decideDto = {
  intent_id: INTENT,
  outcome: 'APPROVED' as const,
  denominator_effect: 'EXCLUDED',
  base_version: 0,
  reason: 'clinic visit',
};

describe('tertiary excuses branch coverage', () => {
  let prisma: PrismaMock;
  let service: TertiaryExcusesService;

  beforeEach(() => {
    prisma = prismaMock();
    service = new TertiaryExcusesService(asPrisma(prisma));
    learnerExists(prisma);
  });

  describe('request', () => {
    beforeEach(() => grant(prisma, 'tertiary.attendance.excuse.request'));

    it('replays a stored intent with the same digest as the stored outcome', async () => {
      prisma.attendance_excuses.findFirst
        .mockResolvedValueOnce({
          id: 'excuse-1',
          request_digest: tertiaryRequestDigest(requestDto),
        })
        .mockResolvedValue(excuseRow);
      const view = await service.request(actor(), requestDto);
      expect(view.id).toBe('excuse-1');
      expect(prisma.attendance_sessions.findFirst).not.toHaveBeenCalled();
      expect(prisma.attendance_excuses.create).not.toHaveBeenCalled();
    });

    it('rejects an intent reused with a different request', async () => {
      prisma.attendance_excuses.findFirst.mockResolvedValueOnce({
        id: 'excuse-1',
        request_digest: 'other',
      });
      await expect(service.request(actor(), requestDto)).rejects.toMatchObject({
        code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      });
    });

    it('answers 404 when the session is not in the leaf', async () => {
      await expect(service.request(actor(), requestDto)).rejects.toMatchObject({
        code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
      });
      expect(prisma.attendance_sessions.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            organization_id: actor().organizationId,
          }),
        }),
      );
    });

    it('fails closed when no approved excuse policy applies', async () => {
      prisma.attendance_sessions.findFirst.mockResolvedValue({ id: SESSION });
      await expect(service.request(actor(), requestDto)).rejects.toMatchObject({
        code: 'TERTIARY_ATTENDANCE.POLICY.MISSING',
      });
    });

    it('rejects a reason category outside the approved policy', async () => {
      prisma.attendance_sessions.findFirst.mockResolvedValue({ id: SESSION });
      approvedRule(prisma, { EXCUSE: EXCUSE_RULE });
      await expect(
        service.request(actor(), { ...requestDto, reason_category: 'HOLIDAY' }),
      ).rejects.toMatchObject({ code: 'VALIDATION.FIELD_INVALID' });
      expect(prisma.attendance_excuses.create).not.toHaveBeenCalled();
    });

    it('creates a request without evidence refs and stores no evidence rows', async () => {
      prisma.attendance_sessions.findFirst.mockResolvedValue({ id: SESSION });
      approvedRule(prisma, { EXCUSE: EXCUSE_RULE });
      prisma.attendance_excuses.create.mockResolvedValue({ id: 'excuse-1' });
      prisma.attendance_excuses.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValue(excuseRow);
      await service.request(actor(), requestDto);
      expect(prisma.attendance_excuses.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            minimum_evidence: null,
            outcome: 'REQUESTED',
          }),
        }),
      );
      expect(
        prisma.attendance_excuse_evidence.createMany,
      ).not.toHaveBeenCalled();
    });
  });

  describe('decide', () => {
    beforeEach(() => grant(prisma, 'tertiary.attendance.excuse.decide'));

    it('answers 404 for an unknown excuse', async () => {
      await expect(
        service.decide(actor(), 'excuse-1', decideDto),
      ).rejects.toMatchObject({
        code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
      });
    });

    it('replays a decided intent with the same digest', async () => {
      prisma.attendance_excuses.findFirst.mockResolvedValue({
        ...excuseRow,
        policy_rule_id: RULE,
        minimum_evidence: null,
      });
      prisma.attendance_excuse_decisions.findFirst.mockResolvedValueOnce({
        id: 'd1',
        request_digest: tertiaryRequestDigest({ id: 'excuse-1', ...decideDto }),
      });
      const view = await service.decide(actor(), 'excuse-1', decideDto);
      expect(view.id).toBe('excuse-1');
      expect(prisma.attendance_excuse_decisions.create).not.toHaveBeenCalled();
    });

    it('fails closed when the excuse policy is no longer approved', async () => {
      prisma.attendance_excuses.findFirst.mockResolvedValue({
        ...excuseRow,
        policy_rule_id: RULE,
        minimum_evidence: null,
      });
      await expect(
        service.decide(actor(), 'excuse-1', decideDto),
      ).rejects.toMatchObject({
        code: 'TERTIARY_ATTENDANCE.POLICY.MISSING',
      });
    });

    it('rejects a stale base version without writing', async () => {
      approvedRule(prisma, { EXCUSE: EXCUSE_RULE });
      prisma.attendance_excuses.findFirst.mockResolvedValue({
        ...excuseRow,
        policy_rule_id: RULE,
        minimum_evidence: null,
      });
      prisma.attendance_excuse_decisions.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ version_no: 3 });
      await expect(
        service.decide(actor(), 'excuse-1', decideDto),
      ).rejects.toMatchObject({
        code: 'TERTIARY_ATTENDANCE.BASE.STALE',
      });
      expect(prisma.attendance_excuse_decisions.create).not.toHaveBeenCalled();
    });

    it('appends the next version, applies the effect and audits', async () => {
      approvedRule(prisma, { EXCUSE: EXCUSE_RULE });
      prisma.attendance_excuses.findFirst
        .mockResolvedValueOnce({
          id: 'excuse-1',
          policy_rule_id: RULE,
          minimum_evidence: null,
        })
        .mockResolvedValue({
          ...excuseRow,
          outcome: 'APPROVED',
          denominator_effect: 'EXCLUDED',
        });
      await service.decide(actor(), 'excuse-1', decideDto);
      expect(prisma.attendance_excuse_decisions.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          version_no: 1,
          outcome: 'APPROVED',
          denominator_effect: 'EXCLUDED',
        }),
      });
      expect(prisma.attendance_excuses.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { outcome: 'APPROVED', denominator_effect: 'EXCLUDED' },
        }),
      );
      expect(prisma.audit_logs.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ action: 'tertiary.excuse.decide' }),
        }),
      );
    });

    it('drops the denominator effect on a rejection', async () => {
      approvedRule(prisma, { EXCUSE: EXCUSE_RULE });
      prisma.attendance_excuses.findFirst
        .mockResolvedValueOnce({
          id: 'excuse-1',
          policy_rule_id: RULE,
          minimum_evidence: null,
        })
        .mockResolvedValue({ ...excuseRow, outcome: 'REJECTED' });
      await service.decide(actor(), 'excuse-1', {
        ...decideDto,
        outcome: 'REJECTED',
      });
      expect(prisma.attendance_excuses.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { outcome: 'REJECTED', denominator_effect: null },
        }),
      );
    });

    it('maps a unique-key race to a state conflict', async () => {
      approvedRule(prisma, { EXCUSE: EXCUSE_RULE });
      prisma.attendance_excuses.findFirst.mockResolvedValue({
        id: 'excuse-1',
        policy_rule_id: RULE,
        minimum_evidence: null,
      });
      prisma.attendance_excuse_decisions.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('dup', {
          code: 'P2002',
          clientVersion: 'x',
        }),
      );
      await expect(
        service.decide(actor(), 'excuse-1', decideDto),
      ).rejects.toMatchObject({
        code: 'TERTIARY_ATTENDANCE.STATE.CONFLICT',
      });
    });

    it('rethrows an unexpected failure unchanged', async () => {
      approvedRule(prisma, { EXCUSE: EXCUSE_RULE });
      prisma.attendance_excuses.findFirst.mockResolvedValue({
        id: 'excuse-1',
        policy_rule_id: RULE,
        minimum_evidence: null,
      });
      prisma.attendance_excuse_decisions.create.mockRejectedValue(
        new Error('db down'),
      );
      await expect(
        service.decide(actor(), 'excuse-1', decideDto),
      ).rejects.toThrow('db down');
    });
  });
});
