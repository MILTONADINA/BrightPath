import {
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { AnalyticsOnboardingStateService } from './analytics-onboarding-state.service';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateOnboardingStateDto } from './dto/create-onboarding-state.dto';

describe('AnalyticsOnboardingStateService', () => {
  const prisma = {
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
    onboarding_state: { findFirst: jest.fn(), updateMany: jest.fn() },
  };
  const service = new AnalyticsOnboardingStateService(
    prisma as unknown as PrismaService,
  );
  const caller = { userId: 'u1', tenantId: 't1' };
  const dto: CreateOnboardingStateDto = {
    persona: 'school_admin',
    current_step: 3,
    total_steps: 11,
    completed_steps: [1, 2],
    skipped_steps: [4],
    correlation_id: '6f1c2a52-3b0e-4c7d-9f55-0b6d1c0a9e11',
    metadata: { source: 'wizard' },
  };
  const sqlOf = () => {
    const q = prisma.$queryRaw.mock.calls[0][0];
    return { text: q.sql.replace(/\s+/g, ' '), values: q.values };
  };

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation(
      (work: (tx: typeof prisma) => Promise<unknown>) => work(prisma),
    );
  });

  it('rejects a missing user or tenant without touching the database', async () => {
    await expect(service.upsert({ userId: '' }, dto)).rejects.toThrow(
      UnauthorizedException,
    );
    await expect(
      service.upsert({ userId: 'u1', tenantId: null }, dto),
    ).rejects.toThrow(ForbiddenException);
    await expect(service.findIncomplete({ userId: '' })).rejects.toThrow(
      UnauthorizedException,
    );
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    expect(prisma.onboarding_state.findFirst).not.toHaveBeenCalled();
  });

  it('upserts one row keyed on (user_id, persona) with JWT-derived user and tenant', async () => {
    prisma.$queryRaw.mockResolvedValue([
      { id: 'row-1', completed_steps: ['1', '2'] },
    ]);
    await service.upsert(caller, dto);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    const { text, values } = sqlOf();
    expect(text).toContain('INSERT INTO public.onboarding_state');
    expect(text).toContain('ON CONFLICT (user_id, persona) DO UPDATE');
    expect(values.slice(0, 3)).toEqual(['u1', 't1', 'school_admin']);
    expect(values).toContainEqual(['1', '2']);
  });

  it('persists the supplied correlation id and keeps an existing one on resume', async () => {
    prisma.$queryRaw.mockResolvedValue([{ id: 'row-1', completed_steps: [] }]);
    await service.upsert(caller, dto);
    const { text, values } = sqlOf();
    expect(values).toContain('6f1c2a52-3b0e-4c7d-9f55-0b6d1c0a9e11');
    expect(text).not.toMatch(/::jsonb, NULL,/);
    expect(text.slice(text.indexOf('DO UPDATE'))).toContain(
      'correlation_id = COALESCE(os.correlation_id, EXCLUDED.correlation_id)',
    );
  });

  it('guards the conflicting row by tenant on the DO UPDATE itself', async () => {
    prisma.$queryRaw.mockResolvedValue([{ id: 'row-1', completed_steps: [] }]);
    await service.upsert(caller, dto);
    const { text } = sqlOf();
    const doUpdate = text.slice(text.indexOf('DO UPDATE'));
    expect(doUpdate).toContain('WHERE os.tenant_id = EXCLUDED.tenant_id');
    expect(doUpdate).not.toMatch(/SET[^W]*tenant_id =/);
    expect(doUpdate).not.toMatch(/SET[^W]*user_id =/);
  });

  it('409s, without a row, when the (user, persona) key belongs to another tenant', async () => {
    prisma.$queryRaw.mockResolvedValue([]);
    await expect(service.upsert(caller, dto)).rejects.toThrow(
      ConflictException,
    );
  });

  it("gives the caller's own untenanted row the session tenant inside the upsert's transaction", async () => {
    prisma.$queryRaw.mockResolvedValue([{ id: 'row-1', completed_steps: [] }]);
    await service.upsert(caller, dto);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.onboarding_state.updateMany).toHaveBeenCalledWith({
      where: { user_id: 'u1', persona: 'school_admin', tenant_id: null },
      data: { tenant_id: 't1' },
    });

    prisma.onboarding_state.updateMany.mockClear();
    await service.upsert({ ...caller, impersonationSessionId: 's1' }, dto);
    expect(prisma.onboarding_state.updateMany).not.toHaveBeenCalled();
  });

  it('returns the stored row with integer steps, never a synthesized object', async () => {
    prisma.$queryRaw.mockResolvedValue([
      {
        id: 'row-1',
        persona: 'school_admin',
        completed_steps: ['1', '2'],
        completed_at: null,
      },
    ]);
    await expect(service.upsert(caller, dto)).resolves.toEqual({
      id: 'row-1',
      persona: 'school_admin',
      completed_steps: [1, 2],
      completed_at: null,
    });
  });

  it('sets completion only when distinct completed steps reach total_steps', async () => {
    prisma.$queryRaw.mockResolvedValue([{ id: 'row-1', completed_steps: [] }]);
    await service.upsert(caller, { ...dto, total_steps: 2 });
    expect(sqlOf().values).toContain(true);

    prisma.$queryRaw.mockClear();
    prisma.$queryRaw.mockResolvedValue([{ id: 'row-1', completed_steps: [] }]);
    await service.upsert(caller, { ...dto, total_steps: 3 });
    expect(sqlOf().values).toContain(false);
  });

  it('findIncomplete reads only the caller tenant-scoped, unfinished row', async () => {
    prisma.onboarding_state.findFirst.mockResolvedValue({
      id: 'row-1',
      completed_steps: ['0'],
    });
    await expect(service.findIncomplete(caller)).resolves.toEqual({
      id: 'row-1',
      completed_steps: [0],
    });
    expect(prisma.onboarding_state.findFirst).toHaveBeenCalledWith({
      where: {
        user_id: 'u1',
        OR: [{ tenant_id: 't1' }, { tenant_id: null }],
        completed_at: null,
      },
      orderBy: { last_updated_at: 'desc' },
    });
  });

  it('findIncomplete returns null when there is no unfinished row for the caller', async () => {
    prisma.onboarding_state.findFirst.mockResolvedValue(null);
    await expect(service.findIncomplete(caller)).resolves.toBeNull();
  });
});
