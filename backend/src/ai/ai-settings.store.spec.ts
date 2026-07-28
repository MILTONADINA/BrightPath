import { ForbiddenException, HttpStatus, Logger } from '@nestjs/common';
import { AiSettingsStore } from './ai-settings.store';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Fail-closed contract for the paid-AI gate.
 *
 * `profiles.tenant_id` is nullable (`String? @db.Uuid`, schema.prisma:3697) and
 * AiController passes `req.user?.tenant_id ?? ''`, so a tenant-less principal
 * reaches this store with an empty string. assertAllowed used to `return` on
 * that input, skipping BOTH the per-tenant feature toggle and the per-tenant
 * daily spend cap — unmetered, uncapped paid Anthropic calls. It must deny.
 */
describe('AiSettingsStore — unresolved tenant fails CLOSED', () => {
  const mockPrisma = {
    tenant_settings: { findFirst: jest.fn(), create: jest.fn() },
    resource_usage_logs: { count: jest.fn(), create: jest.fn() },
    $executeRaw: jest.fn(),
  };
  let store: AiSettingsStore;
  let warn: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
    store = new AiSettingsStore(mockPrisma as unknown as PrismaService);
  });

  afterEach(() => warn.mockRestore());

  it.each([['' as const], ['   ' as const]])(
    'assertAllowed(%p) throws 403 AI_TENANT_UNRESOLVED and touches no tenant row',
    async (tenant) => {
      await expect(
        store.assertAllowed(tenant, 'translation_enabled'),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        store.assertAllowed(tenant, 'translation_enabled'),
      ).rejects.toMatchObject({
        response: { code: 'AI_TENANT_UNRESOLVED' },
        status: HttpStatus.FORBIDDEN,
      });
      expect(mockPrisma.tenant_settings.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.resource_usage_logs.count).not.toHaveBeenCalled();
    },
  );

  it('logs the denial at warn (observable, not silent)', async () => {
    await expect(
      store.assertAllowed('', 'homework_generation_enabled'),
    ).rejects.toThrow(ForbiddenException);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('unresolved tenant context'),
    );
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('homework_generation_enabled'),
    );
  });

  it('still ALLOWS a resolvable tenant that is enabled and under budget', async () => {
    mockPrisma.tenant_settings.findFirst.mockResolvedValue({
      id: 's1',
      settings: { translation_enabled: true, daily_limit: 100 },
      created_at: null,
      updated_at: null,
    });
    mockPrisma.resource_usage_logs.count.mockResolvedValue(1);
    await expect(
      store.assertAllowed('tenant-1', 'translation_enabled'),
    ).resolves.toBeUndefined();
    expect(mockPrisma.resource_usage_logs.count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: 'tenant-1' }),
      }),
    );
  });

  it('recordInvocation warns instead of silently skipping when tenant is unresolved', async () => {
    await store.recordInvocation('  ', 'translation_enabled');
    expect(mockPrisma.resource_usage_logs.create).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('NOT metered'));
  });

  it('recordInvocation bills a resolvable tenant', async () => {
    mockPrisma.resource_usage_logs.create.mockResolvedValue({ id: 'u1' });
    await store.recordInvocation('tenant-1', 'translation_enabled');
    expect(mockPrisma.resource_usage_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          resource_id: 'tenant-1',
          action: 'ai_invocation',
        }),
      }),
    );
  });
});
