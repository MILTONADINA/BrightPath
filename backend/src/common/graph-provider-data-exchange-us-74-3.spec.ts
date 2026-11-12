/**
 * US-74.3 (BP-CRASH-EVENT-AC-001): seeded sensitive crash data is masked at
 * the source, routing follows the approved profile, and the kill switch or a
 * disabled profile yields zero emitted events.
 */
import * as capabilities from './capabilities/provider-data-exchange.capabilities';
import { ErrorCode } from './errors/error-codes';
import {
  DIAGNOSTICS_ADMISSION_ITEMS,
  DiagnosticsProfile,
} from './graph-provider-data-exchange-diagnostics-helper';
import { diagnosticsProfileStore } from './monitoring/diagnostics-profile.store';
import { toDiagnosticsProfile } from './monitoring/diagnostics-profile-refresher.service';
import { gateDiagnosticsEvent } from './monitoring/sentry.service';
import { ProviderDataExchangeDiagnosticsService } from '../analytics/provider-data-exchange-diagnostics.service';

const ENV = process.env.NODE_ENV ?? 'development';
const approved = (o: Partial<DiagnosticsProfile> = {}): DiagnosticsProfile => ({
  environment: ENV,
  provider: 'sentry',
  enabled: true,
  killSwitch: false,
  fieldAllowlist: [],
  sampling: 1,
  region: 'eu',
  retentionDays: 30,
  approvedBy: 'privacy-owner',
  admission: Object.fromEntries(
    DIAGNOSTICS_ADMISSION_ITEMS.map((k) => [k, `ev:${k}`]),
  ),
  ...o,
});

const seeded = () => ({
  event_id: 'e1',
  release: 'r1',
  environment: ENV,
  message: 'login failed password=hunter2 for parent@example.com',
  exception: {
    values: [
      {
        type: 'Error',
        value: 'Bearer eyJhbGciOi.eyJzdWIiOi.sig grade=A',
        stacktrace: {
          frames: [{ filename: 'a.ts', vars: { pin: '1234' } } as any],
        },
      },
    ],
  },
  request: {
    data: { message_body: 'Your child Amina is unwell' },
    headers: { cookie: 'sid=1' },
  },
  breadcrumbs: [{ message: 'typed health note: asthma' }],
  attachments: [{ filename: 'screenshot.png' }],
  user: { id: 'u1', email: 'parent@example.com', ip_address: '10.0.0.1' },
  contexts: { device: { model: 'Tecno', root: true } },
  tags: { correlation_id: 'corr_12345678', tenant_id: 't1' },
});

describe('US-74.3 crash diagnostics are separately enabled and minimized', () => {
  afterEach(() => {
    diagnosticsProfileStore.set(null);
    jest.restoreAllMocks();
  });

  it('BP-CRASH-EVENT-AC-001 seeded sensitive crash data is masked at the source and the kill switch works', () => {
    diagnosticsProfileStore.set(approved());
    const out = gateDiagnosticsEvent(seeded(), () => 0);
    expect(out).not.toBeNull();
    const text = JSON.stringify(out);
    for (const leak of [
      'hunter2',
      'parent@example.com',
      'eyJhbGciOi',
      'Amina',
      'asthma',
      'screenshot',
      '10.0.0.1',
      'Tecno',
      'cookie',
      '1234',
    ]) {
      expect(text).not.toContain(leak);
    }
    expect(out!.tags).toEqual({ correlation_id: 'corr_12345678' });

    diagnosticsProfileStore.engageKillSwitch();
    expect(gateDiagnosticsEvent(seeded(), () => 0)).toBeNull();
    diagnosticsProfileStore.set(approved({ enabled: false }));
    expect(gateDiagnosticsEvent(seeded(), () => 0)).toBeNull();
  });

  it('no profile, another environment, missing approval or sampling-out emit nothing', () => {
    expect(gateDiagnosticsEvent(seeded(), () => 0)).toBeNull();
    diagnosticsProfileStore.set(approved({ environment: 'some-other-env' }));
    expect(gateDiagnosticsEvent(seeded(), () => 0)).toBeNull();
    diagnosticsProfileStore.set(approved({ approvedBy: null }));
    expect(gateDiagnosticsEvent(seeded(), () => 0)).toBeNull();
    diagnosticsProfileStore.set(approved({ sampling: 0.1 }));
    expect(gateDiagnosticsEvent(seeded(), () => 0.5)).toBeNull();
  });

  it('maps the stored control-plane row, ignoring unknown admission keys', () => {
    const p = toDiagnosticsProfile({
      environment: ENV,
      provider: 'sentry',
      enabled: true,
      kill_switch: true,
      field_allowlist: [],
      sampling: { toString: () => '0.250' },
      region: 'eu',
      retention_days: 30,
      admission: { payload_inspected: 'ev', bogus: 'x' },
      approved_by: 'u',
    });
    expect(p).toMatchObject({
      killSwitch: true,
      sampling: 0.25,
      admission: { payload_inspected: 'ev' },
    });
    expect((p.admission as Record<string, string>).bogus).toBeUndefined();
  });

  it('the kill switch is stored and takes effect without a redeploy', async () => {
    diagnosticsProfileStore.set(approved());
    const prisma: any = {
      diagnostics_profiles: {
        findUnique: jest.fn().mockResolvedValue({ environment: ENV }),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    const refresher: any = { refresh: jest.fn().mockResolvedValue(undefined) };
    const svc = new ProviderDataExchangeDiagnosticsService(prisma, refresher);
    await expect(svc.engageKillSwitch('op', ENV)).resolves.toEqual({
      environment: ENV,
      kill_switch: true,
    });
    expect(prisma.diagnostics_profiles.update.mock.calls[0][0]).toMatchObject({
      where: { environment: ENV },
      data: { kill_switch: true },
    });
    expect(gateDiagnosticsEvent(seeded(), () => 0)).toBeNull();
  });

  it('admission evaluation needs the capability and a stored profile', async () => {
    const prisma: any = {
      diagnostics_profiles: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    const svc = new ProviderDataExchangeDiagnosticsService(prisma, {
      refresh: jest.fn(),
    } as any);
    await expect(
      svc.evaluateAdmission('op', ['platform_admin'], ENV),
    ).rejects.toMatchObject({ response: { code: 'CAPABILITY_REQUIRED' } });
    jest
      .spyOn(capabilities, 'assertProviderDataExchangeCapability')
      .mockImplementation(() => undefined);
    await expect(
      svc.evaluateAdmission('op', ['platform_admin'], ENV),
    ).rejects.toMatchObject({ code: ErrorCode.DIAGNOSTICS_PROFILE_NOT_FOUND });
  });
});
