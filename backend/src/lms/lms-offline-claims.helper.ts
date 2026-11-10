import type { MeasurementEvidenceFacts } from '../common/graph-lms-offline-evidence-policy-helper';

interface EvidenceRow {
  journey: string;
  artifact_hash: string;
  device_model: string;
  device_ram_mb: number;
  network_profile: string;
  downlink_kbps: number;
  rtt_ms: number;
  bytes: bigint | null;
  latency_ms: number | null;
  memory_mb: number | null;
  battery_pct: { toString(): string } | null;
  accessibility_mode: boolean;
  thresholds_version: string;
}

/** A stored control-plane evidence row as gate input (no learner data). */
export function evidenceFacts(row: EvidenceRow): MeasurementEvidenceFacts {
  return {
    journey: row.journey,
    artifactHash: row.artifact_hash,
    deviceModel: row.device_model,
    deviceRamMb: row.device_ram_mb,
    networkProfile: row.network_profile,
    downlinkKbps: row.downlink_kbps,
    rttMs: row.rtt_ms,
    bytes: row.bytes === null ? null : Number(row.bytes),
    latencyMs: row.latency_ms,
    memoryMb: row.memory_mb,
    batteryPct:
      row.battery_pct === null ? null : Number(row.battery_pct.toString()),
    accessibilityMode: row.accessibility_mode,
    thresholdsVersion: row.thresholds_version,
  };
}
