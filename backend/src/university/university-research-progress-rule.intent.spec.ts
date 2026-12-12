import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { UniversityResearchProgressRuleService } from './university-research-progress-rule.service';

const ctx = {
  tenantId: 't1',
  userId: 'u1',
  organizationScope: { tenantWide: false, organizationIds: ['s1'] },
} as never;
const dto = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: 'i1',
    programme_id: 'pg1',
    frequency_days: 30,
    minimum_audience: ['supervisor', 'student'],
    ...over,
  }) as never;
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });

function setup() {
  const tx = {
    research_progress_rules: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    programs: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'pg1', organization_id: 's1' }),
    },
    research_progress_rules: { findFirst: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return {
    tx,
    prisma,
    svc: new UniversityResearchProgressRuleService(prisma as never),
  };
}

describe('UniversityResearchProgressRuleService.createRule', () => {
  it('looks the programme up inside tenant and school; unknown is not found', async () => {
    const { prisma, svc } = setup();
    prisma.programs.findFirst.mockResolvedValue(null);
    await expect(svc.createRule(ctx, dto())).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.programs.findFirst.mock.calls[0][0].where).toMatchObject({
      id: 'pg1',
      tenant_id: 't1',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses a programme in a school outside the caller scope', async () => {
    const { prisma, svc } = setup();
    prisma.programs.findFirst.mockResolvedValue({
      id: 'pg1',
      organization_id: 'other',
    });
    await expect(svc.createRule(ctx, dto())).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('writes version 1 with an audit row, then version n+1 after the latest', async () => {
    const { tx, svc } = setup();
    tx.research_progress_rules.create.mockResolvedValue({
      id: 'r1',
      version: 1,
    });
    await expect(svc.createRule(ctx, dto())).resolves.toMatchObject({
      id: 'r1',
    });
    expect(
      tx.research_progress_rules.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: 't1',
      organization_id: 's1',
      programme_id: 'pg1',
      version: 1,
      frequency_days: 30,
      minimum_audience: ['supervisor', 'student'],
      intent_id: 'i1',
      created_by: 'u1',
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'research.progress_rule.created',
      resource_id: 'r1',
      school_id: 's1',
      changes: { version: 1, frequency_days: 30 },
    });
    tx.research_progress_rules.findFirst.mockResolvedValue({ version: 4 });
    tx.research_progress_rules.create.mockResolvedValue({
      id: 'r5',
      version: 5,
    });
    await svc.createRule(ctx, dto({ intent_id: 'i2' }));
    expect(
      tx.research_progress_rules.create.mock.calls[1][0].data.version,
    ).toBe(5);
  });

  it('replays the identical committed intent without writing', async () => {
    const { prisma, svc } = setup();
    const committed = { id: 'r1', programme_id: 'pg1', frequency_days: 30 };
    prisma.research_progress_rules.findFirst.mockResolvedValue(committed);
    await expect(svc.createRule(ctx, dto())).resolves.toBe(committed);
    expect(
      prisma.research_progress_rules.findFirst.mock.calls[0][0].where,
    ).toEqual({ tenant_id: 't1', intent_id: 'i1' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses the same intent for another programme or frequency', async () => {
    const { prisma, svc } = setup();
    prisma.research_progress_rules.findFirst.mockResolvedValue({
      id: 'r1',
      programme_id: 'pgX',
      frequency_days: 30,
    });
    await expect(svc.createRule(ctx, dto())).rejects.toMatchObject({
      code: expect.stringContaining('INTENT'),
    });
    prisma.research_progress_rules.findFirst.mockResolvedValue({
      id: 'r1',
      programme_id: 'pg1',
      frequency_days: 7,
    });
    await expect(svc.createRule(ctx, dto())).rejects.toMatchObject({
      code: expect.stringContaining('INTENT'),
    });
  });

  it('turns a unique race into an intent conflict and rethrows other errors', async () => {
    const { tx, svc } = setup();
    tx.research_progress_rules.create.mockRejectedValue(unique());
    await expect(svc.createRule(ctx, dto())).rejects.toMatchObject({
      code: expect.stringContaining('INTENT'),
    });
    tx.research_progress_rules.create.mockRejectedValue(new Error('boom'));
    await expect(svc.createRule(ctx, dto())).rejects.toThrow('boom');
  });
});
