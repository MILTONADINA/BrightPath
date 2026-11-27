import * as diagnostics from './graph-provider-data-exchange-diagnostics-helper';
import * as exchange from './graph-provider-data-exchange-policy-helper';
import { ErrorCode } from './errors/error-codes';

const {
  DIAGNOSTICS_ADMISSION_ITEMS,
  describeDiagnosticsAdmission,
} = diagnostics;

function profile(
  overrides: Partial<diagnostics.DiagnosticsProfile> = {},
): diagnostics.DiagnosticsProfile {
  const admission = Object.fromEntries(
    DIAGNOSTICS_ADMISSION_ITEMS.map((k) => [k, `evidence://${k}`]),
  );
  return {
    environment: 'staging',
    provider: 'sentry',
    enabled: true,
    killSwitch: false,
    fieldAllowlist: ['route', 'status'],
    sampling: 0.1,
    region: 'eu',
    retentionDays: 30,
    approvedBy: 'operator-1',
    admission,
    ...overrides,
  };
}

describe('describeDiagnosticsAdmission', () => {
  it('returns the admitted result for a complete profile', () => {
    expect(describeDiagnosticsAdmission(profile())).toEqual({
      admitted: true,
      missing: [],
      blockers: [],
    });
  });

  it('itemises every missing checklist item and blocker for a denied profile', () => {
    const out = describeDiagnosticsAdmission(
      profile({
        admission: { payload_inspected: '  ' },
        approvedBy: null,
        region: null,
        retentionDays: 0,
        sampling: 2,
      }),
    );
    expect(out.admitted).toBe(false);
    expect(out.missing).toEqual([...DIAGNOSTICS_ADMISSION_ITEMS]);
    expect(out.blockers).toEqual([
      'approver_missing',
      'region_missing',
      'retention_missing',
      'sampling_out_of_range',
    ]);
  });

  it('reports negative sampling and missing retention as blockers', () => {
    const out = describeDiagnosticsAdmission(
      profile({ sampling: -0.5, retentionDays: null }),
    );
    expect(out).toEqual({
      admitted: false,
      missing: [],
      blockers: ['retention_missing', 'sampling_out_of_range'],
    });
  });
});

describe('diagnostics helper re-exports', () => {
  it('re-exports the exchange verdict builders and error codes unchanged', () => {
    expect(diagnostics.exchangeAllow).toBe(exchange.exchangeAllow);
    expect(diagnostics.exchangeDeny).toBe(exchange.exchangeDeny);
    expect(diagnostics.ErrorCode).toBe(ErrorCode);
  });
});
