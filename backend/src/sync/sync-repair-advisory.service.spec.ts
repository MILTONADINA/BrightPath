import { ConflictException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { BadRequestException } from '@nestjs/common';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SyncRepairAdvisoryDto } from './dto/sync-repair-advisory.dto';
import { SyncRepairAdvisoryController } from './sync-repair-advisory.controller';
import { SyncRepairAdvisoryService } from './sync-repair-advisory.service';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';

// US-57.6 (BP-OFFLINE-REPAIR-001): POST /sync/repair-advisories.

const INTENT = '66666666-6666-4666-8666-666666666666';

function dto(
  overrides: Partial<SyncRepairAdvisoryDto> = {},
): SyncRepairAdvisoryDto {
  return {
    intent_id: INTENT,
    idempotency_key: 'intent-repair-0001',
    repair_kind: 'KEY_LOSS',
    unsynced_count: 3,
    disclosed_rpo:
      'Edits since the last sync on this device cannot be recovered.',
    ...overrides,
  };
}

function stored(overrides: Record<string, unknown> = {}) {
  return {
    id: '77777777-7777-4777-8777-777777777777',
    intent_id: INTENT,
    principal_id: 'user-1',
    idempotency_key: 'intent-repair-0001',
    repair_kind: 'KEY_LOSS',
    unsynced_count: 3,
    disclosed_rpo:
      'Edits since the last sync on this device cannot be recovered.',
    created_at: new Date('2026-11-10T12:00:00.000Z'),
    ...overrides,
  };
}

function build(row: Record<string, unknown>, created = 1) {
  const prisma = withOperationDefaults({
    sync_repair_advisories: {
      createMany: jest.fn().mockResolvedValue({ count: created }),
      findFirstOrThrow: jest.fn().mockResolvedValue(row),
    },
  });
  return { service: new SyncRepairAdvisoryService(prisma), prisma };
}

describe('US-57.6 repair advisory acknowledgement', () => {
  it('US-57.6: stores the disclosed unsynced count and recovery point for the session principal and tenant, and audits it in the same transaction', async () => {
    const { service, prisma } = build(stored());

    const result = await service.acknowledge(dto(), 'user-1', 'tenant-1');

    expect(prisma.sync_repair_advisories.createMany).toHaveBeenCalledWith({
      data: [
        {
          tenant_id: 'tenant-1',
          principal_id: 'user-1',
          intent_id: INTENT,
          idempotency_key: 'intent-repair-0001',
          repair_kind: 'KEY_LOSS',
          unsynced_count: 3,
          disclosed_rpo: dto().disclosed_rpo,
        },
      ],
      skipDuplicates: true,
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 'tenant-1',
        user_id: 'user-1',
        action: 'sync.repair.acknowledge',
        changes: { repair_kind: 'KEY_LOSS', unsynced_count: 3 },
      }),
    });
    expect(result).toMatchObject({
      intent_id: INTENT,
      unsynced_count: 3,
      recovery_of_lost_bytes: 'NOT_CLAIMED',
    });
  });

  it('US-57.6: a replay of the same intent returns the first advisory and writes no second audit row', async () => {
    const { service, prisma } = build(stored(), 0);

    const result = await service.acknowledge(dto(), 'user-1', 'tenant-1');

    expect(result.acknowledged_at).toBe('2026-11-10T12:00:00.000Z');
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it('US-57.6: the same intent with different content (or by another principal) is the canonical reused-with-different-request refusal', async () => {
    const different = build(stored({ unsynced_count: 9 }), 0);
    const otherPrincipal = build(stored({ principal_id: 'someone-else' }), 0);

    for (const { service } of [different, otherPrincipal]) {
      const err = await service
        .acknowledge(dto(), 'user-1', 'tenant-1')
        .catch((e: unknown) => e);
      expect(err).toBeInstanceOf(ConflictException);
      expect((err as ConflictException).getResponse()).toMatchObject({
        code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      });
    }
  });
});

describe('US-57.6 repair advisory controller', () => {
  const service = { acknowledge: jest.fn() };
  const controller = new SyncRepairAdvisoryController(service as never);

  it('keeps authentication and role guards wired and throttles the route', () => {
    expect(
      Reflect.getMetadata(GUARDS_METADATA, SyncRepairAdvisoryController),
    ).toEqual(expect.arrayContaining([SupabaseGuard, RolesGuard]));
    expect(
      Reflect.getMetadata(
        'THROTTLER:LIMITlong',
        SyncRepairAdvisoryController.prototype.acknowledge,
      ),
    ).toBe(30);
  });

  it('passes the session principal and tenant, never a body value', async () => {
    service.acknowledge.mockResolvedValue({ advisory_id: 'a' });
    await controller.acknowledge(
      { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as never,
      dto(),
    );
    expect(service.acknowledge).toHaveBeenCalledWith(
      dto(),
      'user-1',
      'tenant-1',
    );
  });

  it('refuses a request without tenant context before the service', () => {
    expect(() =>
      controller.acknowledge({ user: { sub: 'user-1' } } as never, dto()),
    ).toThrow(BadRequestException);
  });
});
