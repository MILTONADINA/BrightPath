import {
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { AnalyticsOnboardingStateService } from './analytics-onboarding-state.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AnalyticsOnboardingStateService', () => {
  const prisma = {
    $queryRaw: jest.fn(),
    onboarding_state: { findFirst: jest.fn() },
  };
  const service = new AnalyticsOnboardingStateService(
    prisma as unknown as PrismaService,
  );
  const caller = { userId: 'u1', tenantId: 't1' };
  const dto = {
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

  beforeEach(() => jest.resetAllMocks());

  it('writes with server-derived user and tenant as one atomic upsert', async () => {
    prisma.$queryRaw.mockResolvedValue([{ id: 'row-1' }]);
    await expect(service.upsert(caller, dto)).resolves.toEqual({ id: 'row-1' });
    const { text, values } = sqlOf();
    expect(text).toContain('ON CONFLICT (user_id, persona) DO UPDATE');
    expect(values.slice(0, 3)).toEqual(['u1', 't1', 'school_admin']);
    expect(values).toContain(dto.correlation_id);
    expect(values).toContainEqual(['1', '2']);
  });

  it('carries the tenant predicate on the conflicting write itself', async () => {
    prisma.$queryRaw.mockResolvedValue([{ id: 'row-1' }]);
    await service.upsert(caller, dto);
    const { text } = sqlOf();
    const doUpdate = text.slice(text.indexOf('DO UPDATE'));
    expect(doUpdate).toContain('WHERE os.tenant_id = EXCLUDED.tenant_id');
    expect(doUpdate).not.toMatch(/SET[^W]*tenant_id =/);
    expect(doUpdate).not.toMatch(/SET[^W]*user_id =/);
  });

  it('is durably idempotent: replay and completed rows are not overwritten, clocks are the database', async () => {
    prisma.$queryRaw.mockResolvedValue([{ id: 'row-1' }]);
    await service.upsert(caller, dto);
    const { text } = sqlOf();
    expect(text).toContain('os.completed_at IS NULL');
    expect(text).toContain('IS DISTINCT FROM');
    expect(text).toContain('last_updated_at = now()');
    expect(text).toContain('THEN now() END');
    expect(text).toContain(
      'unnest( os.completed_steps || EXCLUDED.completed_steps)',
    );
    expect(sqlOf().values.some((v: unknown) => v instanceof Date)).toBe(false);
  });

  it('returns the tenant-owned stored row when the write was a replay', async () => {
    prisma.$queryRaw.mockResolvedValue([]);
    prisma.onboarding_state.findFirst.mockResolvedValue({ id: 'stored' });
    await expect(service.upsert(caller, dto)).resolves.toEqual({
      id: 'stored',
    });
    expect(prisma.onboarding_state.findFirst).toHaveBeenCalledWith({
      where: { user_id: 'u1', tenant_id: 't1', persona: 'school_admin' },
    });
  });

  it('409s, without returning the row, when the key is owned by another tenant or has no tenant', async () => {
    prisma.$queryRaw.mockResolvedValue([]);
    prisma.onboarding_state.findFirst.mockResolvedValue(null);
    await expect(service.upsert(caller, dto)).rejects.toThrow(
      ConflictException,
    );
  });

  it('keeps a non-uuid correlation id in metadata instead of failing the uuid column', async () => {
    prisma.$queryRaw.mockResolvedValue([{ id: 'row-1' }]);
    await service.upsert(caller, { ...dto, correlation_id: 'not-a-uuid' });
    const { values } = sqlOf();
    expect(values).toContain(
      JSON.stringify({ source: 'wizard', correlation_id: 'not-a-uuid' }),
    );
    expect(values).not.toContain('not-a-uuid');
  });

  it('rejects a missing user or tenant without touching the database', async () => {
    await expect(service.upsert({ userId: '' }, dto)).rejects.toThrow(
      UnauthorizedException,
    );
    await expect(service.upsert({ userId: 'u1' }, dto)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.findIncomplete({ userId: 'u1' })).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    expect(prisma.onboarding_state.findFirst).not.toHaveBeenCalled();
  });

  it('finds the caller own incomplete state within the tenant, or null', async () => {
    prisma.onboarding_state.findFirst.mockResolvedValueOnce({ id: 'row-1' });
    await expect(service.findIncomplete(caller)).resolves.toEqual({
      id: 'row-1',
    });
    expect(prisma.onboarding_state.findFirst).toHaveBeenCalledWith({
      where: { user_id: 'u1', tenant_id: 't1', completed_at: null },
      orderBy: { last_updated_at: 'desc' },
    });
    prisma.onboarding_state.findFirst.mockResolvedValueOnce(null);
    await expect(service.findIncomplete(caller)).resolves.toBeNull();
  });
});
