import type { PrismaService } from '../../prisma/prisma.service';
import {
  DIAGNOSTICS_PROFILE_REFRESH_MS,
  DiagnosticsProfileRefresherService,
  toDiagnosticsProfile,
  type DiagnosticsProfileRow,
} from './diagnostics-profile-refresher.service';
import { diagnosticsProfileStore } from './diagnostics-profile.store';

const row = (
  over: Partial<DiagnosticsProfileRow> = {},
): DiagnosticsProfileRow => ({
  environment: 'test',
  provider: 'sentry',
  enabled: true,
  kill_switch: false,
  field_allowlist: ['level'],
  sampling: { toString: () => '0.25' },
  region: 'eu',
  retention_days: 30,
  admission: {
    payload_inspected: 'ref-1',
    breadcrumbs_reviewed: 7,
    unknown: 'x',
  },
  approved_by: 'owner',
  ...over,
});

describe('toDiagnosticsProfile', () => {
  it('maps a row and keeps only known string admission items', () => {
    expect(toDiagnosticsProfile(row())).toEqual({
      environment: 'test',
      provider: 'sentry',
      enabled: true,
      killSwitch: false,
      fieldAllowlist: ['level'],
      sampling: 0.25,
      region: 'eu',
      retentionDays: 30,
      approvedBy: 'owner',
      admission: { payload_inspected: 'ref-1' },
    });
  });

  it('treats a non-object admission as empty', () => {
    expect(
      toDiagnosticsProfile(row({ admission: null, sampling: 1 })).admission,
    ).toEqual({});
    expect(toDiagnosticsProfile(row({ admission: 'x' })).admission).toEqual({});
  });
});

describe('DiagnosticsProfileRefresherService', () => {
  const findUnique = jest.fn();
  const service = () =>
    new DiagnosticsProfileRefresherService({
      diagnostics_profiles: { findUnique },
    } as unknown as PrismaService);

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    findUnique.mockReset();
    diagnosticsProfileStore.set(null);
  });

  it('loads the profile of the current environment into the store', async () => {
    findUnique.mockResolvedValue(row({ kill_switch: true }));
    await service().refresh();
    expect(findUnique).toHaveBeenCalledWith({
      where: { environment: process.env.NODE_ENV ?? 'development' },
    });
    // the stored kill switch stops transmission
    expect(diagnosticsProfileStore.gate().decide()).toEqual({
      transmit: false,
      reason: 'kill_switch',
    });
  });

  it('stores no profile when none is configured', async () => {
    const set = jest.spyOn(diagnosticsProfileStore, 'set');
    findUnique.mockResolvedValue(null);
    await service().refresh();
    expect(set).toHaveBeenCalledWith(null);
    expect(diagnosticsProfileStore.gate().decide().transmit).toBe(false);
  });

  it('fails closed (clears the profile) when the read throws', async () => {
    const clear = jest.spyOn(diagnosticsProfileStore, 'clear');
    findUnique.mockRejectedValue(new Error('db down'));
    await expect(service().refresh()).resolves.toBeUndefined();
    expect(clear).toHaveBeenCalled();
  });

  it('refreshes on init and on an unref-ed interval until destroyed', async () => {
    jest.useFakeTimers();
    findUnique.mockResolvedValue(null);
    const svc = service();
    await svc.onModuleInit();
    expect(findUnique).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(DIAGNOSTICS_PROFILE_REFRESH_MS);
    expect(findUnique).toHaveBeenCalledTimes(2);
    svc.onModuleDestroy();
    jest.advanceTimersByTime(DIAGNOSTICS_PROFILE_REFRESH_MS * 3);
    expect(findUnique).toHaveBeenCalledTimes(2);
    svc.onModuleDestroy();
  });
});

describe('diagnosticsProfileStore', () => {
  afterEach(() => diagnosticsProfileStore.set(null));

  it('an engaged kill switch blocks transmission until a new profile is set', () => {
    diagnosticsProfileStore.set(toDiagnosticsProfile(row()));
    diagnosticsProfileStore.engageKillSwitch();
    expect(diagnosticsProfileStore.gate('test').decide()).toEqual({
      transmit: false,
      reason: 'kill_switch',
    });
  });
});
