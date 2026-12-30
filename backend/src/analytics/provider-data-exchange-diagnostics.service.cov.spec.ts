import { ProviderDataExchangeDiagnosticsService } from './provider-data-exchange-diagnostics.service';
import { DomainException } from '../common/errors/domain.exception';

jest.mock('../common/capabilities/provider-data-exchange.capabilities', () => ({
  PROVIDER_DATA_EXCHANGE_CAPABILITIES: {
    DIAGNOSTICS_ADMIT: 'diagnostics.admit',
  },
  assertProviderDataExchangeCapability: jest.fn(),
}));
jest.mock('../common/graph-provider-data-exchange-diagnostics-helper', () => ({
  describeDiagnosticsAdmission: jest.fn(() => ({
    admitted: false,
    missing: ['region'],
    blockers: ['kill'],
  })),
}));
jest.mock('../common/monitoring/diagnostics-profile-refresher.service', () => ({
  toDiagnosticsProfile: jest.fn((row: { provider: string }) => ({
    provider: row.provider,
    enabled: true,
    killSwitch: false,
    sampling: 1,
    region: 'eu',
    retentionDays: 7,
    fieldAllowlist: ['event'],
  })),
}));
jest.mock('../common/monitoring/diagnostics-profile.store', () => ({
  diagnosticsProfileStore: { engageKillSwitch: jest.fn() },
}));

describe('ProviderDataExchangeDiagnosticsService', () => {
  const row = { environment: 'local', provider: 'none' };
  const findUnique = jest.fn();
  const update = jest.fn();
  const refresh = jest.fn();
  const service = new ProviderDataExchangeDiagnosticsService(
    { diagnostics_profiles: { findUnique, update } } as never,
    { refresh } as never,
  );

  beforeEach(() => {
    findUnique.mockReset();
    update.mockReset();
    refresh.mockReset();
  });

  it('refuses an environment with no profile', async () => {
    findUnique.mockResolvedValue(null);
    await expect(
      service.evaluateAdmission('actor-1', ['operator'], 'local'),
    ).rejects.toBeInstanceOf(DomainException);
    expect(findUnique).toHaveBeenCalledWith({
      where: { environment: 'local' },
    });
  });

  it('returns the admission checklist without enabling transmission', async () => {
    findUnique.mockResolvedValue(row);
    await expect(
      service.evaluateAdmission('actor-1', ['operator'], 'local'),
    ).resolves.toMatchObject({
      environment: 'local',
      provider: 'none',
      admitted: false,
      missing: ['region'],
      blockers: ['kill'],
    });
  });

  it('engages the kill switch and refreshes', async () => {
    findUnique.mockResolvedValue(row);
    await expect(service.engageKillSwitch('actor-1', 'local')).resolves.toEqual(
      {
        environment: 'local',
        kill_switch: true,
      },
    );
    expect(update).toHaveBeenCalledWith({
      where: { environment: 'local' },
      data: { kill_switch: true, updated_at: expect.any(Date) },
    });
    expect(refresh).toHaveBeenCalled();
  });
});
