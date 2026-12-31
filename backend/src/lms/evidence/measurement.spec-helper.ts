import type { RetainedMeasurement } from './lms-measurement-evidence-lifecycle.service';
import { LMS_ACCESSIBILITY_CHECKS } from '../../common/graph-lms-offline-evidence-policy-helper';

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
