import { randomUUID } from 'crypto';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TenantRestrictionController } from './tenant-restriction.controller';
import { TenantRestrictionService } from './tenant-restriction.service';
import { AUTHOR, NOW, TENANT_A } from './testing/offer-db.fixture';

/** INV-CONTRACT-023: restrict and lift publish the whole `tenant_restrictions` row (first write and replay). */
function restrictionDb() {
  const restrictions: Record<string, unknown>[] = [];
  const events: Record<string, unknown>[] = [];
  const match = (
    row: Record<string, unknown>,
    where: Record<string, unknown>,
  ) => Object.entries(where).every(([key, value]) => row[key] === value);
  const tx = {
    // The tenant lock, and the in-transaction authority generation bump.
    $queryRaw: jest.fn(async (q: { sql: string }) =>
      q.sql.includes('authority_generations')
        ? [{ generation: 1n }]
        : [{ id: TENANT_A }],
    ),
    tenant_restrictions: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          restrictions.find((row) => match(row, where)) ?? null,
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: randomUUID(),
          lift_effective_at: null,
          lift_reason: null,
          lifted_by: null,
          created_at: NOW,
          ...data,
        };
        restrictions.push(row);
        return row;
      }),
      updateMany: jest.fn(
        async ({
          where,
          data,
        }: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          const won = restrictions.filter((row) => match(row, where));
          for (const row of won) {
            for (const [key, value] of Object.entries(data)) {
              const step = (value as { increment?: number } | null)?.increment;
              row[key] = step === undefined ? value : Number(row[key]) + step;
            }
          }
          return { count: won.length };
        },
      ),
    },
    tenant_restriction_events: {
      findUnique: jest.fn(
        async ({
          where,
        }: {
          where: { tenant_id_intent_id: Record<string, unknown> };
        }) =>
          events.find((row) => match(row, where.tenant_id_intent_id)) ?? null,
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        events.push(data);
        return data;
      }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  return { ...tx, $transaction: (fn: (t: typeof tx) => unknown) => fn(tx) };
}

describe('INV-CONTRACT-023 tenant restriction response matches its published DTO', () => {
  it('restrict: first write and the replay', async () => {
    const service = new TenantRestrictionService(restrictionDb() as never);
    const dto = {
      kind: 'suspend' as const,
      effective_at: '2026-11-10T12:00:00Z',
      reason: 'Contract breach under review',
      intent_id: 'restrict-1',
    };
    const first = await service.restrict(TENANT_A, AUTHOR, dto, NOW);
    const replay = await service.restrict(TENANT_A, AUTHOR, dto, NOW);
    expect([first.state, replay.id]).toEqual(['in_force', first.id]);
    expect(
      [first, replay].flatMap((body) =>
        routeResponseMismatches(TenantRestrictionController, 'restrict', body),
      ),
    ).toEqual([]);
  });

  it('lift: the lifted row, its replay and the recorded state a later lift sees', async () => {
    const service = new TenantRestrictionService(restrictionDb() as never);
    const restricted = await service.restrict(
      TENANT_A,
      AUTHOR,
      {
        kind: 'restrict' as const,
        effective_at: '2026-11-10T12:00:00Z',
        reason: 'Overdue invoice',
        intent_id: 'restrict-2',
      },
      NOW,
    );
    const dto = {
      effective_at: '2026-11-12T12:00:00Z',
      reason: 'Invoice settled',
      intent_id: 'lift-1',
    };
    const lifted = await service.lift(TENANT_A, restricted.id, AUTHOR, dto);
    const replay = await service.lift(TENANT_A, restricted.id, AUTHOR, dto);
    const later = await service.lift(TENANT_A, restricted.id, AUTHOR, {
      ...dto,
      intent_id: 'lift-2',
    });
    expect([lifted.state, replay.state, later.state]).toEqual([
      'lifted',
      'lifted',
      'lifted',
    ]);
    expect(
      [lifted, replay, later].flatMap((body) =>
        routeResponseMismatches(TenantRestrictionController, 'lift', body),
      ),
    ).toEqual([]);
  });
});
