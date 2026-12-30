import { Prisma } from '@prisma/client';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { DIAGNOSTICS_ADMISSION_ITEMS } from '../common/graph-provider-data-exchange-diagnostics-helper';
import { ProviderDataExchangeDiagnosticsController } from './provider-data-exchange-diagnostics.controller';
import { ProviderDataExchangeDiagnosticsService } from './provider-data-exchange-diagnostics.service';

/**
 * INV-CONTRACT-023: the operator diagnostics routes publish what the service
 * returns. The real profile mapper and admission evaluator run on full
 * `diagnostics_profiles` rows; only the capability check and the in-process
 * profile store are stubbed.
 */
jest.mock('../common/capabilities/provider-data-exchange.capabilities', () => ({
  ...jest.requireActual<object>(
    '../common/capabilities/provider-data-exchange.capabilities',
  ),
  assertProviderDataExchangeCapability: jest.fn(),
}));
jest.mock('../common/monitoring/diagnostics-profile.store', () => ({
  diagnosticsProfileStore: { engageKillSwitch: jest.fn() },
}));

const admitted = {
  id: '30000000-0000-4000-8000-000000000001',
  environment: 'staging',
  provider: 'sentry',
  enabled: true,
  kill_switch: false,
  field_allowlist: ['event_id', 'release'],
  sampling: new Prisma.Decimal('0.250'),
  region: 'eu-west-1',
  retention_days: 30,
  admission: Object.fromEntries(
    DIAGNOSTICS_ADMISSION_ITEMS.map((item) => [item, `evidence:${item}`]),
  ),
  approved_by: '40000000-0000-4000-8000-000000000001',
  approved_at: new Date('2026-11-01T00:00:00Z'),
  updated_at: new Date('2026-11-01T00:00:00Z'),
};
const unconfigured = {
  ...admitted,
  environment: 'local',
  provider: 'none',
  enabled: false,
  field_allowlist: [],
  sampling: new Prisma.Decimal('0'),
  region: null,
  retention_days: null,
  admission: {},
  approved_by: null,
  approved_at: null,
};

describe('INV-CONTRACT-023 diagnostics responses match their published DTOs', () => {
  it('an admitted and an unconfigured profile, and the kill switch', async () => {
    const rows = [admitted, unconfigured];
    const prisma = {
      diagnostics_profiles: {
        findUnique: jest.fn(
          async ({ where }: { where: { environment: string } }) =>
            rows.find((r) => r.environment === where.environment) ?? null,
        ),
        update: jest.fn(async () => ({})),
      },
    };
    const service = new ProviderDataExchangeDiagnosticsService(
      prisma as never,
      { refresh: jest.fn(async () => undefined) } as never,
    );
    const ok = await service.evaluateAdmission('op-1', [], 'staging');
    const blocked = await service.evaluateAdmission('op-1', [], 'local');
    const killed = await service.engageKillSwitch('op-1', 'staging');
    expect(ok.admitted).toBe(true);
    expect(blocked.admitted).toBe(false);
    expect(blocked.region).toBeNull();
    const mismatches = [
      ...[ok, blocked].flatMap((body) =>
        routeResponseMismatches(
          ProviderDataExchangeDiagnosticsController,
          'evaluateAdmission',
          body,
        ),
      ),
      ...routeResponseMismatches(
        ProviderDataExchangeDiagnosticsController,
        'engageKillSwitch',
        killed,
      ),
    ];
    expect(mismatches).toEqual([]);
  });
});
