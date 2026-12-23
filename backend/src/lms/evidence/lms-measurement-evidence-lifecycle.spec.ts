import { actor, command, fixture, intent } from './lms-evidence.spec-helper';
import {
  LmsMeasurementEvidenceLifecycleService,
  type MeasurementCommand,
  type RetainedMeasurement,
} from './lms-measurement-evidence-lifecycle.service';
import { LMS_ACCESSIBILITY_CHECKS } from '../../common/graph-lms-offline-evidence-policy-helper';

export const measurementRequest: MeasurementCommand = {
  ...command,
  profileId: 'profile-1',
  journey: 'read',
  artifactHash: 'a'.repeat(64),
  thresholdsVersion: 'thresholds-1',
};
export function measurement(): RetainedMeasurement {
  return {
    profileId: 'profile-1',
    preparedBy: 'author',
    tool: 'retained-runner',
    facts: {
      journey: 'read',
      artifactHash: 'a'.repeat(64),
      deviceModel: 'cohort-phone',
      deviceRamMb: 2048,
      networkProfile: 'adverse',
      downlinkKbps: 100,
      rttMs: 500,
      bytes: 1000,
      latencyMs: 10,
      memoryMb: 20,
      batteryPct: 1,
      accessibilityMode: true,
      thresholdsVersion: 'thresholds-1',
    },
    cohort: {
      deviceModel: 'cohort-phone',
      maxDeviceRamMb: 3072,
      networkProfile: 'adverse',
      maxDownlinkKbps: 500,
      minRttMs: 300,
    },
    thresholds: {
      version: 'thresholds-1',
      maxBytes: 2000,
      maxLatencyMs: 100,
      maxMemoryMb: 100,
      maxBatteryPct: 2,
      degradationRef: 'connected-text',
    },
    accessibility: {
      results: Object.fromEntries(
        LMS_ACCESSIBILITY_CHECKS.map((check) => [check, 'pass']),
      ),
      hasMedia: true,
      hasAssessment: true,
      minTouchTargetPx: 48,
      touchTargetExceptionRef: null,
    },
  };
}

describe('J188 retained exact-artifact measurement lifecycle', () => {
  it('derives pass from retained profile/cohort budgets and accessibility, then appends a failed correction', async () => {
    const f = fixture();
    const retained = measurement();
    const resolve = jest.fn(async () => retained);
    const service = new LmsMeasurementEvidenceLifecycleService(f.writer, {
      resolve,
    });
    expect(await service.record(actor, measurementRequest)).toMatchObject({
      version: 1,
    });
    expect(await service.record(actor, measurementRequest)).toMatchObject({
      version: 1,
    });
    expect(resolve).toHaveBeenCalledTimes(1);
    const breach = measurement();
    breach.facts = { ...breach.facts, bytes: 9999 };
    resolve.mockResolvedValueOnce(breach);
    await service.record(actor, {
      ...measurementRequest,
      baseVersion: 1,
      intentId: intent(2),
    });
    expect(f.tables.lms_measurement_evidence).toMatchObject([
      { passed: true, bytes: 1000n },
      { passed: false, bytes: 9999n },
    ]);
    expect(f.tx.$executeRaw.mock.calls.length).toBeGreaterThan(0);
  });

  it('default source refuses without claiming verification', async () => {
    await expect(
      new LmsMeasurementEvidenceLifecycleService(fixture().writer).record(
        actor,
        measurementRequest,
      ),
    ).rejects.toMatchObject({
      response: { code: 'LMS_MEASUREMENT_SOURCE_NOT_AVAILABLE' },
    });
  });

  it.each([
    'profileId',
    'preparedBy',
    'journey',
    'artifactHash',
    'thresholdsVersion',
  ])('binds retained %s to the exact command', async (field) => {
    const f = fixture();
    const retained = measurement();
    if (field === 'profileId' || field === 'preparedBy')
      retained[field] = 'other';
    else retained.facts = { ...retained.facts, [field]: 'other' };
    await expect(
      new LmsMeasurementEvidenceLifecycleService(f.writer, {
        resolve: async () => retained,
      }).record(actor, measurementRequest),
    ).rejects.toMatchObject({
      response: { code: 'LMS_MEASUREMENT_BINDING_INVALID' },
    });
  });

  it.each([
    'missing_thresholds',
    'missing_cohort',
    'accessibility',
    'missing_metrics',
  ])('retains %s as failed, never clear', async (kind) => {
    const f = fixture();
    const retained = measurement();
    if (kind === 'missing_thresholds') retained.thresholds = null;
    if (kind === 'missing_cohort') retained.cohort = null;
    if (kind === 'accessibility')
      retained.accessibility = { ...retained.accessibility, results: {} };
    if (kind === 'missing_metrics')
      retained.facts = {
        ...retained.facts,
        bytes: null,
        latencyMs: null,
        memoryMb: null,
        batteryPct: null,
      };
    await new LmsMeasurementEvidenceLifecycleService(f.writer, {
      resolve: async () => retained,
    }).record(actor, measurementRequest);
    expect(f.tables.lms_measurement_evidence[0].passed).toBe(false);
  });

  it.each([
    { bytes: -1 },
    { latencyMs: -1 },
    { memoryMb: Infinity },
    { batteryPct: 101 },
    { deviceRamMb: 0 },
    { downlinkKbps: 0 },
    { rttMs: -1 },
    { deviceModel: '' },
    { networkProfile: '' },
  ])('refuses invalid measured data %j', async (patch) => {
    const f = fixture();
    const retained = measurement();
    retained.facts = { ...retained.facts, ...patch };
    await expect(
      new LmsMeasurementEvidenceLifecycleService(f.writer, {
        resolve: async () => retained,
      }).record(actor, measurementRequest),
    ).rejects.toMatchObject({
      response: { code: 'LMS_EVIDENCE_INPUT_INVALID' },
    });
    expect(f.tables.lms_measurement_evidence).toHaveLength(0);
  });

  it('refuses malformed exact artifact binding before custody lookup', async () => {
    await expect(
      new LmsMeasurementEvidenceLifecycleService(fixture().writer).record(
        actor,
        { ...measurementRequest, artifactHash: 'other' },
      ),
    ).rejects.toMatchObject({
      response: { code: 'LMS_EVIDENCE_INPUT_INVALID' },
    });
  });
});
