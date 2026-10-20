import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { AnalyticsOnboardingStateService } from './analytics-onboarding-state.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AnalyticsOnboardingStateService', () => {
  const prisma = {
    onboarding_state: { upsert: jest.fn(), findFirst: jest.fn() },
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

  beforeEach(() => jest.clearAllMocks());

  it('upserts on (user, persona) with server-derived user and tenant', async () => {
    prisma.onboarding_state.upsert.mockResolvedValue({ id: 'row-1' });
    await expect(service.upsert(caller, dto)).resolves.toEqual({ id: 'row-1' });
    const arg = prisma.onboarding_state.upsert.mock.calls[0][0];
    expect(arg.where).toEqual({
      user_id_persona: { user_id: 'u1', persona: 'school_admin' },
    });
    expect(arg.create).toMatchObject({
      user_id: 'u1',
      tenant_id: 't1',
      current_step: 3,
      completed_steps: ['1', '2'],
      skipped_steps: [4],
      correlation_id: dto.correlation_id,
    });
    expect(arg.update).not.toHaveProperty('tenant_id');
    expect(arg.update).not.toHaveProperty('user_id');
  });

  it('keeps a non-uuid correlation id in metadata instead of failing the uuid column', async () => {
    prisma.onboarding_state.upsert.mockResolvedValue({ id: 'row-1' });
    await service.upsert(caller, { ...dto, correlation_id: 'not-a-uuid' });
    const arg = prisma.onboarding_state.upsert.mock.calls[0][0];
    expect(arg.create.correlation_id).toBeNull();
    expect(arg.create.metadata).toMatchObject({
      source: 'wizard',
      correlation_id: 'not-a-uuid',
    });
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
    expect(prisma.onboarding_state.upsert).not.toHaveBeenCalled();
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
