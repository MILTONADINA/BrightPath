import {
  DIAGNOSTICS_ADMISSION_ITEMS,
  DISABLED_DIAGNOSTICS_PROFILE,
  DiagnosticsProfile,
  channelEnabled,
  decideDiagnosticsTransmission,
} from './graph-provider-data-exchange-diagnostics-helper';

const approved = (o: Partial<DiagnosticsProfile> = {}): DiagnosticsProfile => ({
  ...DISABLED_DIAGNOSTICS_PROFILE('production'),
  provider: 'sentry',
  enabled: true,
  sampling: 0.1,
  region: 'eu',
  retentionDays: 30,
  approvedBy: 'operator-1',
  admission: Object.fromEntries(
    DIAGNOSTICS_ADMISSION_ITEMS.map((k) => [k, `ev-${k}`]),
  ),
  ...o,
});

describe('BP-CRASH-DIAGNOSTICS-001 FR-007 diagnostics are enabled only by an approved profile', () => {
  it('sends nothing without a profile (DSN presence is not authority)', () => {
    expect(decideDiagnosticsTransmission(null, 'production')).toEqual({
      transmit: false,
      reason: 'no_profile',
    });
  });

  it('defaults to disabled', () => {
    const d = decideDiagnosticsTransmission(
      DISABLED_DIAGNOSTICS_PROFILE('production'),
      'production',
    );
    expect(d).toEqual({ transmit: false, reason: 'profile_disabled' });
  });

  it('refuses an enabled profile with no approver or incomplete admission', () => {
    expect(
      decideDiagnosticsTransmission(
        approved({ approvedBy: null }),
        'production',
      ),
    ).toMatchObject({ transmit: false, reason: 'not_approved' });
    expect(
      decideDiagnosticsTransmission(approved({ admission: {} }), 'production'),
    ).toMatchObject({ transmit: false, reason: 'admission_incomplete' });
  });

  it('refuses a profile approved for another environment', () => {
    expect(decideDiagnosticsTransmission(approved(), 'staging')).toMatchObject({
      transmit: false,
      reason: 'environment_mismatch',
    });
  });

  it('transmits only under a fully approved profile for this environment', () => {
    expect(decideDiagnosticsTransmission(approved(), 'production')).toEqual({
      transmit: true,
      sampling: 0.1,
    });
  });

  it('keeps diagnostics separate from telemetry and analytics', () => {
    const flags = {
      crash_diagnostics: false,
      operational_telemetry: true,
      product_analytics: true,
    };
    expect(channelEnabled('crash_diagnostics', flags)).toBe(false);
    expect(channelEnabled('operational_telemetry', flags)).toBe(true);
  });
});
