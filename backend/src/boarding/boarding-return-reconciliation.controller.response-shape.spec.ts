import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TENANT_WIDE_BOARDING_SCOPE } from './boarding-organization-scope.helper';
import {
  listOpenReturnDiscrepancies,
  resolveReturnDiscrepancy,
} from './boarding-return-discrepancy.helper';
import { BoardingReturnReconciliationController } from './boarding-return-reconciliation.controller';
import {
  forEachRowMode,
  schemaPrismaFake,
  schemaRow,
  shapeUuid,
  SHAPE_TENANT,
  type RowMode,
} from './schema-row-prisma.spec-helper';

/** INV-CONTRACT-023: the open-discrepancy list and a resolution publish what their helpers return. */
function mismatches(handler: string, value: unknown): string[] {
  return routeResponseMismatches(
    BoardingReturnReconciliationController,
    handler,
    value,
  );
}

async function listScenario(mode: RowMode): Promise<string[]> {
  const fake = schemaPrismaFake(mode);
  fake.queue('boarding_return_discrepancies.findMany', [
    schemaRow('boarding_return_discrepancies', mode, { status: 'open' }),
  ]);
  const rows = await listOpenReturnDiscrepancies(
    fake.client,
    SHAPE_TENANT,
    50,
    TENANT_WIDE_BOARDING_SCOPE,
  );
  expect(rows).toHaveLength(1);
  // The route returns a bare array; each element is the published item DTO.
  return rows.flatMap((row) => mismatches('listDiscrepancies', row));
}

async function resolveScenario(mode: RowMode): Promise<string[]> {
  const fake = schemaPrismaFake(mode);
  fake.queue(
    'boarding_return_discrepancies.findFirst',
    schemaRow('boarding_return_discrepancies', mode, { status: 'open' }),
    schemaRow('boarding_return_discrepancies', mode, { status: 'resolved' }),
  );
  const resolved = await resolveReturnDiscrepancy(
    fake.client,
    shapeUuid('boarding_return_discrepancies.id'),
    SHAPE_TENANT,
    shapeUuid('resolver'),
    'Learner confirmed back at 18:05 by the matron',
    TENANT_WIDE_BOARDING_SCOPE,
  );
  expect(resolved).not.toBeNull();
  return mismatches('resolveDiscrepancy', resolved);
}

describe('INV-CONTRACT-023 boarding return-reconciliation responses match their published DTOs', () => {
  it('listDiscrepancies: each listed discrepancy', async () => {
    expect(await forEachRowMode(listScenario)).toEqual([]);
  });

  it('resolveDiscrepancy: the resolved discrepancy row', async () => {
    expect(await forEachRowMode(resolveScenario)).toEqual([]);
  });
});
