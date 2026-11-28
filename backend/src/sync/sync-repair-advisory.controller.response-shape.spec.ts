import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { SyncRepairAdvisoryController } from './sync-repair-advisory.controller';
import { SyncRepairAdvisoryService } from './sync-repair-advisory.service';
import type { SyncRepairAdvisoryDto } from './dto/sync-repair-advisory.dto';

/** INV-CONTRACT-023: the repair advisory route publishes `SyncRepairAdvisoryResult`. */
const USER = '11111111-1111-4111-8111-111111111111';

function prisma() {
  let stored: Record<string, unknown> | null = null;
  const tx = {
    sync_repair_advisories: {
      createMany: jest.fn(
        async ({ data }: { data: Record<string, unknown>[] }) => {
          if (stored) return { count: 0 };
          stored = {
            id: '22222222-2222-4222-8222-222222222222',
            created_at: new Date('2026-11-10T12:00:00Z'),
            ...data[0],
          };
          return { count: 1 };
        },
      ),
      findFirstOrThrow: jest.fn(async () => stored),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  return { $transaction: (fn: (t: typeof tx) => unknown) => fn(tx) };
}

describe('INV-CONTRACT-023 sync repair advisory response matches its published DTO', () => {
  it('acknowledge: first advisory and the replay', async () => {
    const service = new SyncRepairAdvisoryService(prisma() as never);
    const dto = {
      intent_id: '33333333-3333-4333-8333-333333333333',
      idempotency_key: 'repair-1',
      repair_kind: 'USER_RESET',
      unsynced_count: 3,
      disclosed_rpo: 'Last sync 2026-11-10T08:00Z',
    } as SyncRepairAdvisoryDto;
    const first = await service.acknowledge(dto, USER, 'tenant-1');
    const replay = await service.acknowledge(dto, USER, 'tenant-1');
    expect(replay).toEqual(first);
    expect(
      routeResponseMismatches(
        SyncRepairAdvisoryController,
        'acknowledge',
        first,
      ),
    ).toEqual([]);
  });
});
