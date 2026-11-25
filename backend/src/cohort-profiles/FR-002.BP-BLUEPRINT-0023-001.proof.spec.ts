import { missingBudgetMethodology } from './profile-budget.helper';
import type { CohortProfilesRecordBudgetDto } from './dto/cohort-profiles-evidence.dto';

const complete = (): CohortProfilesRecordBudgetDto => ({
  intent_id: 'budget-1',
  profile_key: 'first-school-portal-v1',
  metric: 'startup',
  device: {
    model: 'Entry phone X1',
    os: 'Android 13',
    ram_mb: 3072,
    storage_gb: 32,
    browser: 'Chrome 130',
  },
  network: { name: 'slow-4g', downlink_kbps: 1600, rtt_ms: 150 },
  power_condition: 'battery 50%, saver off',
  storage_condition: '80% full',
  percentile: 75,
  sample_size: 30,
  window_start: '2026-11-01T00:00:00Z',
  window_end: '2026-11-02T00:00:00Z',
  value: '2450.5',
  unit: 'milliseconds',
  owner: 'engineering-lead',
  evidence_ref: 'lb-24/run-1',
});

describe('feature 08 performance budget proof', () => {
  it('FR-002 BP-BLUEPRINT-0023-001: a budget with device, percentile, sample, window and conditions is valid', () => {
    expect(missingBudgetMethodology(complete())).toEqual([]);
  });

  it('FR-002 BP-BLUEPRINT-0023-001: a budget without the power and storage conditions is invalid', () => {
    const dto = complete();
    delete dto.power_condition;
    delete dto.storage_condition;
    expect(missingBudgetMethodology(dto)).toEqual(
      expect.arrayContaining(['power_condition', 'storage_condition']),
    );
  });

  it('FR-002 BP-BLUEPRINT-0023-001: a universal number with no methodology is invalid and names each missing part', () => {
    const missing = missingBudgetMethodology({
      intent_id: 'x',
      profile_key: 'p',
      metric: 'startup',
      value: '1000',
      unit: 'milliseconds',
    } as unknown as CohortProfilesRecordBudgetDto);
    expect(missing).toEqual(
      expect.arrayContaining(['percentile', 'sample_size']),
    );
    expect(missing.some((m) => m.startsWith('device'))).toBe(true);
    expect(missing.some((m) => m.startsWith('network'))).toBe(true);
  });
});
