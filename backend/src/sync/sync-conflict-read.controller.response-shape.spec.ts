import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { SyncConflictReadController } from './sync-conflict-read.controller';
import { SyncConflictResolutionService } from './sync-conflict-resolution.service';
import type { SyncConflictResolutionDto } from './dto/sync-conflict-resolution.dto';

/** INV-CONTRACT-023: the conflict read and resolution publish `conflictView` / `resolutionResult`. */
const CONFLICT = '99999999-9999-4999-8999-999999999999';
const RECORD = '11111111-1111-4111-8111-111111111111';
const SCHOOL = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const RESOLVER = '22222222-2222-4222-8222-222222222222';
const AUTHORED = { base_version: '2026-11-10T09:00:00.000Z', payload: {} };

const conflictRow = (over: Record<string, unknown> = {}) => ({
  id: CONFLICT,
  tenant_id: '33333333-3333-4333-8333-333333333333',
  organization_id: SCHOOL,
  principal_id: '44444444-4444-4444-8444-444444444444',
  intent_id: '55555555-5555-4555-8555-555555555555',
  operation_id: 'attendance_records.upsert',
  record_id: RECORD,
  conflict_class: 'ATTENDANCE_REGISTER',
  authored_version: AUTHORED,
  server_version: { id: RECORD, status: 'excused' },
  server_updated_at: new Date('2026-11-10T10:00:00.000Z'),
  created_at: new Date('2026-11-10T10:00:01.000Z'),
  ...over,
});

function service(conflict: Record<string, unknown>) {
  const resolutions: Record<string, unknown>[] = [];
  const prisma = withOperationDefaults(
    {
      sync_conflicts: { findFirst: jest.fn().mockResolvedValue(conflict) },
      sync_conflict_resolutions: {
        findFirst: jest.fn(
          async ({ where }: { where: { intent_id: string } }) =>
            resolutions.find((r) => r.intent_id === where.intent_id) ?? null,
        ),
        findMany: jest.fn(async () => resolutions),
        count: jest.fn(async () => resolutions.length),
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          const row = {
            conflict_version: data.conflict_version,
            resolver_id: data.resolver_id,
            action: data.action,
            intent_id: data.intent_id,
            idempotency_key: data.idempotency_key,
            authored_version: data.authored_version,
            server_version: data.server_version ?? null,
            created_at: new Date('2026-11-10T11:00:00.000Z'),
          };
          resolutions.push(row);
          return row;
        }),
      },
    },
    [{ role: 'teacher', organization_id: SCHOOL }],
  );
  return new SyncConflictResolutionService(
    prisma,
    {} as never,
    {} as never,
    {} as never,
  );
}

const keepServer: SyncConflictResolutionDto = {
  resolution_version: 1,
  intent_id: '66666666-6666-4666-8666-666666666666',
  idempotency_key: 'intent-resolution-01',
  action: 'KEEP_SERVER',
} as SyncConflictResolutionDto;

describe('INV-CONTRACT-023 sync conflict responses match their published DTOs', () => {
  it('getConflict and resolve: open, appended, replayed and resolved; with and without a server version', async () => {
    const read: unknown[] = [];
    const resolved: unknown[] = [];
    for (const row of [
      conflictRow(),
      conflictRow({ server_version: null, server_updated_at: null }),
    ]) {
      const s = service(row);
      read.push(await s.get(CONFLICT, 'tenant-1', RESOLVER));
      resolved.push(
        await s.resolve(CONFLICT, keepServer, RESOLVER, 'tenant-1'),
        await s.resolve(CONFLICT, keepServer, RESOLVER, 'tenant-1'),
      );
      read.push(await s.get(CONFLICT, 'tenant-1', RESOLVER));
    }
    expect(read).toMatchObject([
      { state: 'OPEN', resolutions: [] },
      { state: 'RESOLVED', resolution_version: 2 },
      { state: 'OPEN', server_version: null },
      { state: 'RESOLVED' },
    ]);
    const C = SyncConflictReadController;
    expect([
      ...read.flatMap((body) =>
        routeResponseMismatches(C, 'getConflict', body),
      ),
      ...resolved.flatMap((body) =>
        routeResponseMismatches(C, 'resolve', body),
      ),
    ]).toEqual([]);
  });
});
