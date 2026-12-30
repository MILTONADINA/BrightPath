import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { UniversityResearchReminderRuleService } from './university-research-reminder-rule.service';
import { intentDigest } from './university-research-reminders-db.helper';
import { universityTestContext } from './university-test-context.spec-helper';

describe('UniversityResearchReminderRuleService', () => {
  const T = 'tenant-1';
  const ctx = universityTestContext(T, 'actor-1');
  const scoped = universityTestContext(T, 'actor-1', 'hod', 'org-1');
  const prisma = {
    $transaction: jest.fn(),
    programs: { findFirst: jest.fn() },
    research_reminder_rules: { findFirst: jest.fn(), create: jest.fn() },
    research_reminder_consents: { findFirst: jest.fn(), create: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
  };
  const service = new UniversityResearchReminderRuleService(
    prisma as unknown as PrismaService,
  );
  const unique = () =>
    new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 't',
    });
  const conflict = {
    response: expect.objectContaining({
      code: ErrorCode.RESEARCH_INTENT_CONFLICT,
    }),
  };

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
      fn(prisma),
    );
  });

  describe('createRule', () => {
    const dto = {
      programme_id: 'p-1',
      due_work: 'thesis',
      lead_days: 7,
      intent_id: 'i-1',
    };

    it('404s a programme outside the caller school scope', async () => {
      prisma.programs.findFirst.mockResolvedValue(null);
      await expect(
        service.createRule(scoped, dto as never),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.programs.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'p-1',
            tenant_id: T,
            organization_id: { in: ['org-1'] },
          },
        }),
      );
    });

    it('refuses a programme school the scope does not cover', async () => {
      prisma.programs.findFirst.mockResolvedValue({
        id: 'p-1',
        organization_id: 'org-2',
      });
      await expect(
        service.createRule(scoped, dto as never),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('replays a matching committed intent and refuses a divergent one', async () => {
      prisma.programs.findFirst.mockResolvedValue({
        id: 'p-1',
        organization_id: 'org-1',
      });
      const committed = {
        programme_id: 'p-1',
        due_work: 'thesis',
        lead_days: 7,
      };
      prisma.research_reminder_rules.findFirst.mockResolvedValueOnce(committed);
      await expect(service.createRule(ctx, dto as never)).resolves.toBe(
        committed,
      );
      for (const diff of [
        { programme_id: 'p-2' },
        { due_work: 'x' },
        { lead_days: 3 },
      ]) {
        prisma.research_reminder_rules.findFirst.mockResolvedValueOnce({
          ...committed,
          ...diff,
        });
        await expect(
          service.createRule(ctx, dto as never),
        ).rejects.toMatchObject(conflict);
      }
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('creates the next rule version and audits it', async () => {
      prisma.programs.findFirst.mockResolvedValue({
        id: 'p-1',
        organization_id: 'org-1',
      });
      prisma.research_reminder_rules.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ version: 2 });
      prisma.research_reminder_rules.create.mockImplementation(({ data }) =>
        Promise.resolve({ id: 'r-3', ...data }),
      );
      const created = await service.createRule(ctx, dto as never);
      expect(created).toMatchObject({
        version: 3,
        tenant_id: T,
        organization_id: 'org-1',
        intent_digest: intentDigest(['org-1', 'p-1', 'thesis', 7]),
      });
      expect(prisma.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'research.reminder_rule.created',
          school_id: 'org-1',
        }),
      });
    });

    it('starts at version 1 when no prior rule exists', async () => {
      prisma.programs.findFirst.mockResolvedValue({
        id: 'p-1',
        organization_id: 'org-1',
      });
      prisma.research_reminder_rules.findFirst.mockResolvedValue(null);
      prisma.research_reminder_rules.create.mockImplementation(({ data }) =>
        Promise.resolve({ id: 'r-1', ...data }),
      );
      await expect(
        service.createRule(ctx, dto as never),
      ).resolves.toMatchObject({
        version: 1,
      });
    });

    it('maps a unique violation to an intent conflict and rethrows others', async () => {
      prisma.programs.findFirst.mockResolvedValue({
        id: 'p-1',
        organization_id: 'org-1',
      });
      prisma.research_reminder_rules.findFirst.mockResolvedValue(null);
      prisma.$transaction.mockRejectedValueOnce(unique());
      await expect(service.createRule(ctx, dto as never)).rejects.toMatchObject(
        conflict,
      );
      const boom = new Error('x');
      prisma.$transaction.mockRejectedValueOnce(boom);
      await expect(service.createRule(ctx, dto as never)).rejects.toBe(boom);
    });
  });

  describe('recordConsent', () => {
    const dto = {
      organization_id: 'org-1',
      recipient_user_id: 'u-2',
      purpose: 'due_work',
      active: true,
      intent_id: 'c-1',
    };
    const digest = intentDigest(['org-1', 'u-2', 'due_work', true]);

    it('refuses a school outside the caller scope before reading', async () => {
      await expect(
        service.recordConsent(scoped, {
          ...dto,
          organization_id: 'org-2',
        } as never),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(
        prisma.research_reminder_consents.findFirst,
      ).not.toHaveBeenCalled();
    });

    it('replays the same intent and refuses a different body', async () => {
      prisma.research_reminder_consents.findFirst.mockResolvedValueOnce({
        intent_digest: digest,
      });
      await expect(
        service.recordConsent(scoped, dto as never),
      ).resolves.toEqual({
        intent_digest: digest,
      });
      prisma.research_reminder_consents.findFirst.mockResolvedValueOnce({
        intent_digest: 'x',
      });
      await expect(
        service.recordConsent(scoped, dto as never),
      ).rejects.toMatchObject(conflict);
    });

    it('records consent with its digest and audits it', async () => {
      prisma.research_reminder_consents.findFirst.mockResolvedValue(null);
      prisma.research_reminder_consents.create.mockImplementation(({ data }) =>
        Promise.resolve({ id: 'c', ...data }),
      );
      await expect(
        service.recordConsent(ctx, dto as never),
      ).resolves.toMatchObject({
        tenant_id: T,
        recorded_by: 'actor-1',
        intent_digest: digest,
      });
      expect(prisma.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'research.reminder_consent.recorded',
        }),
      });
    });

    it('maps a unique violation to an intent conflict and rethrows others', async () => {
      prisma.research_reminder_consents.findFirst.mockResolvedValue(null);
      prisma.$transaction.mockRejectedValueOnce(unique());
      await expect(
        service.recordConsent(ctx, dto as never),
      ).rejects.toMatchObject(conflict);
      const boom = new Error('x');
      prisma.$transaction.mockRejectedValueOnce(boom);
      await expect(service.recordConsent(ctx, dto as never)).rejects.toBe(boom);
    });
  });
});
