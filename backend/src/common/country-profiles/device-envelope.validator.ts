/**
 * FR-002 (`BP-DEVICE-PERFORMANCE-EVIDENCE-001`,
 * `BP-DEVICE-PERFORMANCE-EVIDENCE-AC-001`, US-11.1, SC-004).
 *
 * Performance budgets come from the actual cohort operating envelope. A budget
 * may be frozen only when startup, interaction, memory, storage, battery and
 * sync were each measured on the selected obtainable low-end device (at most
 * 3 GB RAM, OWNER-UX-001-Q1) under a network no better than Lighthouse
 * "Slow 4G", images are bounded, and a foreground-recovery run with background
 * work denied passed.
 *
 * NON-ACTIVATING: device envelopes are versioned release evidence in the
 * repository; no write endpoint exists. A labelled network class alone is not
 * evidence (BLUEPRINT 12.4, spec C5). Pure decision function, default "not
 * frozen".
 */
import {
  asRecord,
  freezeReasons,
  isCatalogueCountryCode,
  isFinitePositiveNumber,
  isNonEmptyString,
  type UnknownRecord,
} from './evidence-shape.helper';

export const DEVICE_MEASUREMENT_DIMENSIONS = [
  'STARTUP',
  'INTERACTION',
  'MEMORY',
  'STORAGE',
  'BATTERY',
  'SYNC',
] as const;
export type DeviceMeasurementDimension =
  (typeof DEVICE_MEASUREMENT_DIMENSIONS)[number];

export function isDeviceMeasurementDimension(
  value: unknown,
): value is DeviceMeasurementDimension {
  return (
    typeof value === 'string' &&
    (DEVICE_MEASUREMENT_DIMENSIONS as readonly string[]).includes(value)
  );
}

/** OWNER-UX-001-Q1: the selected phone has at most 3 GB RAM. */
export const MAX_SELECTED_DEVICE_RAM_GB = 3 as const;

/**
 * Lighthouse "Slow 4G" mobile throttling (Lighthouse `mobileSlow4G`): 150 ms
 * RTT, 1.6 Mbit/s (1638.4 kbit/s) throughput, 750 kbit/s x 0.9 upload. A
 * profile is "no better than Slow 4G" when its RTT is at least, and each
 * throughput at most, these values.
 */
export const LIGHTHOUSE_SLOW_4G = Object.freeze({
  rtt_ms: 150,
  downlink_kbps: 1638.4,
  uplink_kbps: 675,
});

export interface NetworkConditions {
  readonly label: string;
  readonly rtt_ms: number;
  readonly downlink_kbps: number;
  readonly uplink_kbps: number;
}

export interface SelectedDevice {
  readonly model: string;
  readonly ram_gb: number;
  /** Bought new in the school's country (OWNER-UX-001-DEVICE). */
  readonly obtainable_in_country: boolean;
  readonly country_code: string;
}

export interface DeviceThreshold {
  readonly dimension: DeviceMeasurementDimension;
  readonly limit: number;
  readonly unit: string;
}

export interface DeviceMeasurement {
  readonly dimension: DeviceMeasurementDimension;
  readonly value: number;
  readonly unit: string;
  /** Must equal the selected device model. */
  readonly device_model: string;
  /** The conditions this measurement ran under. */
  readonly network: NetworkConditions;
  readonly evidence_ref: string;
}

export interface BackgroundDeniedRun {
  readonly device_model: string;
  readonly background_work_denied: boolean;
  readonly foreground_recovery_passed: boolean;
  readonly evidence_ref: string;
}

export interface DeviceEnvelope {
  readonly device: SelectedDevice;
  readonly network_profile: NetworkConditions;
  readonly thresholds: readonly DeviceThreshold[];
  readonly measurements: readonly DeviceMeasurement[];
  readonly image_bound_kb: number | null;
  readonly background_denied_run: BackgroundDeniedRun | null;
}

export type DeviceEnvelopeRefusal =
  | 'ENVELOPE_NOT_AN_OBJECT'
  | 'DEVICE_MISSING'
  | 'DEVICE_RAM_INVALID'
  | 'DEVICE_RAM_ABOVE_3_GB'
  | 'DEVICE_NOT_OBTAINABLE_IN_COUNTRY'
  | 'NETWORK_PROFILE_INVALID'
  | 'NETWORK_BETTER_THAN_SLOW_4G'
  | 'THRESHOLD_MISSING'
  | 'THRESHOLD_MALFORMED'
  | 'MEASUREMENT_MISSING'
  | 'MEASUREMENT_MALFORMED'
  | 'MEASUREMENT_NOT_ON_SELECTED_DEVICE'
  | 'MEASUREMENT_NETWORK_BETTER_THAN_SLOW_4G'
  | 'MEASUREMENT_UNIT_MISMATCH'
  | 'IMAGES_UNBOUNDED'
  | 'BACKGROUND_DENIED_RUN_MISSING'
  | 'BACKGROUND_DENIED_RUN_NOT_ON_SELECTED_DEVICE'
  | 'BACKGROUND_WORK_NOT_DENIED'
  | 'FOREGROUND_RECOVERY_FAILED';

export interface DeviceEnvelopeVerdict {
  /** True only when the budget may be frozen from this evidence. */
  readonly frozen: boolean;
  readonly reasons: readonly DeviceEnvelopeRefusal[];
}

function readNetwork(value: unknown): NetworkConditions | null {
  const network = asRecord(value);
  if (
    !network ||
    !isNonEmptyString(network.label) ||
    !isFinitePositiveNumber(network.rtt_ms) ||
    !isFinitePositiveNumber(network.downlink_kbps) ||
    !isFinitePositiveNumber(network.uplink_kbps)
  ) {
    return null;
  }
  return network as unknown as NetworkConditions;
}

/** True when `network` is Slow 4G or worse on every axis. */
export function isNoBetterThanSlow4G(network: NetworkConditions): boolean {
  return (
    network.rtt_ms >= LIGHTHOUSE_SLOW_4G.rtt_ms &&
    network.downlink_kbps <= LIGHTHOUSE_SLOW_4G.downlink_kbps &&
    network.uplink_kbps <= LIGHTHOUSE_SLOW_4G.uplink_kbps
  );
}

function checkDevice(
  value: unknown,
  reasons: DeviceEnvelopeRefusal[],
): string | null {
  const device = asRecord(value);
  if (!device || !isNonEmptyString(device.model)) {
    reasons.push('DEVICE_MISSING');
    return null;
  }
  if (!isFinitePositiveNumber(device.ram_gb)) {
    reasons.push('DEVICE_RAM_INVALID');
  } else if (device.ram_gb > MAX_SELECTED_DEVICE_RAM_GB) {
    reasons.push('DEVICE_RAM_ABOVE_3_GB');
  }
  if (
    device.obtainable_in_country !== true ||
    !isCatalogueCountryCode(device.country_code)
  ) {
    reasons.push('DEVICE_NOT_OBTAINABLE_IN_COUNTRY');
  }
  return device.model;
}

function readThresholds(
  value: unknown,
  reasons: DeviceEnvelopeRefusal[],
): ReadonlyMap<DeviceMeasurementDimension, string> {
  const units = new Map<DeviceMeasurementDimension, string>();
  if (Array.isArray(value)) {
    for (const item of value) {
      const threshold = asRecord(item);
      if (
        !threshold ||
        !isDeviceMeasurementDimension(threshold.dimension) ||
        !isFinitePositiveNumber(threshold.limit) ||
        !isNonEmptyString(threshold.unit)
      ) {
        reasons.push('THRESHOLD_MALFORMED');
        continue;
      }
      units.set(threshold.dimension, threshold.unit);
    }
  }
  if (
    DEVICE_MEASUREMENT_DIMENSIONS.some((dimension) => !units.has(dimension))
  ) {
    reasons.push('THRESHOLD_MISSING');
  }
  return units;
}

function checkMeasurement(
  measurement: UnknownRecord,
  deviceModel: string | null,
  thresholdUnits: ReadonlyMap<DeviceMeasurementDimension, string>,
  reasons: DeviceEnvelopeRefusal[],
): boolean {
  const network = readNetwork(measurement.network);
  if (
    !isDeviceMeasurementDimension(measurement.dimension) ||
    typeof measurement.value !== 'number' ||
    !Number.isFinite(measurement.value) ||
    measurement.value < 0 ||
    !isNonEmptyString(measurement.unit) ||
    !isNonEmptyString(measurement.device_model) ||
    !isNonEmptyString(measurement.evidence_ref) ||
    !network
  ) {
    reasons.push('MEASUREMENT_MALFORMED');
    return false;
  }
  let counts = true;
  if (deviceModel === null || measurement.device_model !== deviceModel) {
    reasons.push('MEASUREMENT_NOT_ON_SELECTED_DEVICE');
    counts = false;
  }
  if (!isNoBetterThanSlow4G(network)) {
    reasons.push('MEASUREMENT_NETWORK_BETTER_THAN_SLOW_4G');
    counts = false;
  }
  const expectedUnit = thresholdUnits.get(measurement.dimension);
  if (expectedUnit !== undefined && expectedUnit !== measurement.unit) {
    reasons.push('MEASUREMENT_UNIT_MISMATCH');
  }
  return counts;
}

function checkMeasurements(
  value: unknown,
  deviceModel: string | null,
  thresholdUnits: ReadonlyMap<DeviceMeasurementDimension, string>,
  reasons: DeviceEnvelopeRefusal[],
): void {
  const measured = new Set<DeviceMeasurementDimension>();
  if (Array.isArray(value)) {
    for (const item of value) {
      const measurement = asRecord(item);
      if (!measurement) {
        reasons.push('MEASUREMENT_MALFORMED');
        continue;
      }
      if (checkMeasurement(measurement, deviceModel, thresholdUnits, reasons)) {
        measured.add(measurement.dimension as DeviceMeasurementDimension);
      }
    }
  }
  // Only a measurement on the selected device under Slow 4G or worse counts.
  if (
    DEVICE_MEASUREMENT_DIMENSIONS.some((dimension) => !measured.has(dimension))
  ) {
    reasons.push('MEASUREMENT_MISSING');
  }
}

function checkBackgroundDeniedRun(
  value: unknown,
  deviceModel: string | null,
  reasons: DeviceEnvelopeRefusal[],
): void {
  const run = asRecord(value);
  if (!run || !isNonEmptyString(run.evidence_ref)) {
    reasons.push('BACKGROUND_DENIED_RUN_MISSING');
    return;
  }
  if (deviceModel === null || run.device_model !== deviceModel) {
    reasons.push('BACKGROUND_DENIED_RUN_NOT_ON_SELECTED_DEVICE');
  }
  if (run.background_work_denied !== true) {
    reasons.push('BACKGROUND_WORK_NOT_DENIED');
  }
  if (run.foreground_recovery_passed !== true) {
    reasons.push('FOREGROUND_RECOVERY_FAILED');
  }
}

/**
 * Decides whether the performance budget described by `envelope` may be
 * frozen. Every refusal is reported. `frozen` is true only with no refusal.
 */
export function validateDeviceEnvelope(
  envelope: unknown,
): DeviceEnvelopeVerdict {
  const reasons: DeviceEnvelopeRefusal[] = [];
  const input = asRecord(envelope);
  if (!input) {
    return Object.freeze({
      frozen: false,
      reasons: freezeReasons<DeviceEnvelopeRefusal>(['ENVELOPE_NOT_AN_OBJECT']),
    });
  }
  const deviceModel = checkDevice(input.device, reasons);

  const network = readNetwork(input.network_profile);
  if (!network) {
    reasons.push('NETWORK_PROFILE_INVALID');
  } else if (!isNoBetterThanSlow4G(network)) {
    reasons.push('NETWORK_BETTER_THAN_SLOW_4G');
  }

  const thresholdUnits = readThresholds(input.thresholds, reasons);
  checkMeasurements(input.measurements, deviceModel, thresholdUnits, reasons);

  if (!isFinitePositiveNumber(input.image_bound_kb)) {
    reasons.push('IMAGES_UNBOUNDED');
  }
  checkBackgroundDeniedRun(input.background_denied_run, deviceModel, reasons);

  const frozen = freezeReasons(reasons);
  return Object.freeze({ frozen: frozen.length === 0, reasons: frozen });
}
