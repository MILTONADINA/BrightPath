import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { BoardingDashboardController } from './boarding-dashboard.controller';
import { getDormitoryDashboard } from './boarding-dormitory-dashboard.helper';
import { TENANT_WIDE_BOARDING_SCOPE } from './boarding-organization-scope.helper';
import {
  forEachRowMode,
  schemaPrismaFake,
  shapeUuid,
  SHAPE_TENANT,
  type RowMode,
} from './schema-row-prisma.spec-helper';

/** INV-CONTRACT-023: the dormitory dashboard publishes what its helper returns. */
async function dashboardScenario(mode: RowMode): Promise<string[]> {
  const fake = schemaPrismaFake(mode);
  fake.queue('dormitory_rooms.count', 3);
  fake.queue('bed_allocations.count', 5);
  fake.queue('exeat_requests.count', 2, 1, 0);
  const body = await getDormitoryDashboard(
    fake.client,
    SHAPE_TENANT,
    shapeUuid('dormitories.id'),
    TENANT_WIDE_BOARDING_SCOPE,
  );
  expect(body.counts.placements).toBe(5);
  return routeResponseMismatches(
    BoardingDashboardController,
    'dashboard',
    body,
  );
}

describe('INV-CONTRACT-023 boarding dashboard response matches its published DTO', () => {
  it('dashboard: counts, notice and physical-state counts', async () => {
    expect(await forEachRowMode(dashboardScenario)).toEqual([]);
  });
});
