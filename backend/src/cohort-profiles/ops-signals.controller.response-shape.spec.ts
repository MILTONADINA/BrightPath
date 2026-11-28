import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import {
  SHAPE_NOW,
  cohortShapeWorld,
} from './cohort-profiles-shape.spec-helper';
import { OpsSignalsController } from './ops-signals.controller';
import { OpsSignalsService } from './ops-signals.service';
import type { CohortProfilesApproveSignalInventoryDto } from './dto/cohort-profiles-signals.dto';

/** INV-CONTRACT-023: inventory approval and the journey read publish what the service returns. */
const inventory: CohortProfilesApproveSignalInventoryDto = {
  intent_id: 'inv-1',
  inventory_type: 'OPERATIONS',
  journey: 'login',
  signal_name: 'login_outcome',
  unit: 'milliseconds',
  outcome_values: ['requested', 'succeeded', 'failed'],
  fields: [{ name: 'tenant_ref', transform: 'OPAQUE_ID' }],
  labels: [{ name: 'channel', allowed_values: ['web', 'native'] }],
  retention_class: 'ops-telemetry',
  retention_days: 30,
  alert_owner: 'on-call-operator',
  runbook_ref: 'runbooks/login.md',
  missing_signal_after_seconds: 900,
};

describe('INV-CONTRACT-023 ops signal responses match their published DTOs', () => {
  it('approve: first write and the replay return the selected inventory row', async () => {
    const { prisma } = cohortShapeWorld();
    const service = new OpsSignalsService(prisma as never);
    const first = await service.approveInventory('actor-1', inventory);
    const replay = await service.approveInventory('actor-1', inventory);
    expect(replay).toEqual(first);
    expect(
      routeResponseMismatches(OpsSignalsController, 'approve', first),
    ).toEqual([]);
  });

  it('read: an observed signal with outcomes, an unknown signal and drop counts', async () => {
    const { raw, prisma } = cohortShapeWorld();
    const signal = (signal_name: string) => ({
      signal_name,
      unit: 'milliseconds',
      missing_signal_after_seconds: 900,
      alert_owner: 'on-call-operator',
      runbook_ref: 'runbooks/login.md',
    });
    raw.signal_inventories.findMany.mockResolvedValue([
      signal('login_latency'),
      signal('login_outcome'),
    ]);
    raw.operational_signal_events.findFirst
      .mockResolvedValueOnce({
        observed_at: new Date(SHAPE_NOW.getTime() - 60_000),
      })
      .mockResolvedValueOnce(null);
    raw.operational_signal_events.groupBy
      .mockResolvedValueOnce([{ outcome: 'succeeded', _count: { _all: 4 } }])
      .mockResolvedValueOnce([]);
    raw.operational_signal_drops.groupBy.mockResolvedValue([
      { reason: 'queue_full', _count: { _all: 2 } },
    ]);
    const body = await new OpsSignalsService(prisma as never).readJourney(
      'login',
      SHAPE_NOW,
    );
    expect(body.signals.map((s) => s.state)).toEqual(['OBSERVED', 'UNKNOWN']);
    expect(routeResponseMismatches(OpsSignalsController, 'read', body)).toEqual(
      [],
    );
  });
});
