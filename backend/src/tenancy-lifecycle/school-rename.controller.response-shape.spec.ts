import { randomUUID } from 'crypto';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { SchoolRenameController } from './school-rename.controller';
import { SchoolRenameService } from './school-rename.service';
import { AUTHOR, NOW, TENANT_A } from './testing/offer-db.fixture';

/** INV-CONTRACT-023: rename publishes the whole `school_name_versions` row (first write and replay). */
const LEAF = '55555555-5555-4555-8555-555555555555';

function renameDb() {
  const versions: Record<string, unknown>[] = [];
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'owner' }]),
    organizations: {
      findFirst: jest.fn().mockResolvedValue({ id: LEAF, name: 'Old Name' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    schools: {
      count: jest.fn().mockResolvedValue(1),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    school_name_versions: {
      findUnique: jest.fn(
        async ({
          where,
        }: {
          where: { tenant_id_intent_id: { intent_id: string } };
        }) =>
          versions.find(
            (row) => row.intent_id === where.tenant_id_intent_id.intent_id,
          ) ?? null,
      ),
      findFirst: jest.fn(async () => versions.at(-1) ?? null),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = { id: randomUUID(), created_at: NOW, ...data };
        versions.push(row);
        return row;
      }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  return { ...tx, $transaction: (fn: (t: typeof tx) => unknown) => fn(tx) };
}

describe('INV-CONTRACT-023 school rename response matches its published DTO', () => {
  it('rename: first version and the replay', async () => {
    const service = new SchoolRenameService(renameDb() as never);
    const scope = { tenantWide: false, organizationIds: [LEAF] };
    const dto = {
      display_name: 'New Name',
      base_version: 0,
      intent_id: 'rename-1',
    };
    const first = await service.rename(TENANT_A, LEAF, AUTHOR, scope, dto);
    const replay = await service.rename(TENANT_A, LEAF, AUTHOR, scope, dto);
    expect([first.version, first.previous_name, replay.id]).toEqual([
      1,
      'Old Name',
      first.id,
    ]);
    expect(
      [first, replay].flatMap((body) =>
        routeResponseMismatches(SchoolRenameController, 'rename', body),
      ),
    ).toEqual([]);
  });
});
