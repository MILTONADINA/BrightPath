import { Prisma } from '@prisma/client';
import {
  accessibilityFailures,
  evaluateJourneyMeasurement,
  type MeasurementEvidenceFacts,
  type JourneyThresholds,
} from '../../common/graph-lms-offline-evidence-policy-helper';
import type { LmsOfflineCohort } from '../../common/graph-lms-offline-experience-policy-helper';
import type {
  EvidenceActor,
  EvidenceCommand,
  EvidenceTx,
} from './lms-evidence-contract';
import {
  LmsEvidenceWriter,
  nextEvidenceVersion,
  evidenceRefused,
  requireEvidenceInput,
} from './lms-evidence-write.helper';

export interface MeasurementCommand extends EvidenceCommand {
  profileId: string;
  journey: string;
  artifactHash: string;
  thresholdsVersion: string;
}
export interface RetainedMeasurement {
  profileId: string;
  preparedBy: string;
  tool: string;
  facts: MeasurementEvidenceFacts;
  cohort: LmsOfflineCohort | null;
  thresholds: JourneyThresholds | null;
  accessibility: Parameters<typeof accessibilityFailures>[0];
}
/** Trusted verification-pipeline custody: checks admission to the exact global
 * profile, retained artifact/run, tool identity and published thresholds. Never
 * bind to browser uploads or a caller-controlled 'passed' toggle.
 */
export interface LmsMeasurementSource {
  resolve(
    tx: EvidenceTx,
    actor: EvidenceActor,
    command: MeasurementCommand,
  ): Promise<RetainedMeasurement | null>;
}
export const noMeasurementSource: LmsMeasurementSource = {
  resolve: () => Promise.resolve(null),
};

export class LmsMeasurementEvidenceLifecycleService {
  constructor(
    private readonly writer: LmsEvidenceWriter,
    private readonly source: LmsMeasurementSource = noMeasurementSource,
  ) {}

  async record(actor: EvidenceActor, command: MeasurementCommand) {
    requireEvidenceInput(
      command.profileId.length > 0 &&
        command.profileId.length <= 64 &&
        command.journey.length > 0 &&
        command.journey.length <= 64 &&
        /^[0-9a-f]{64}$/.test(command.artifactHash),
    );
    return this.writer.write(
      'measurement',
      actor,
      command,
      async (tx) => {
        const retained = await this.source.resolve(tx, actor, command);
        if (!retained) evidenceRefused('LMS_MEASUREMENT_SOURCE_NOT_AVAILABLE');
        const f = retained.facts;
        if (
          retained.profileId !== command.profileId ||
          retained.preparedBy !== command.preparedBy ||
          f.journey !== command.journey ||
          f.artifactHash !== command.artifactHash ||
          f.thresholdsVersion !== command.thresholdsVersion
        )
          evidenceRefused('LMS_MEASUREMENT_BINDING_INVALID');
        requireEvidenceInput(
          retained.tool.trim().length > 0 &&
            retained.tool.length <= 64 &&
            f.deviceModel.trim().length > 0 &&
            f.deviceModel.length <= 128 &&
            f.networkProfile.trim().length > 0 &&
            f.networkProfile.length <= 64 &&
            f.thresholdsVersion.trim().length > 0 &&
            f.thresholdsVersion.length <= 64 &&
            [f.deviceRamMb, f.downlinkKbps].every(
              (n) => Number.isSafeInteger(n) && n > 0 && n <= 2147483647,
            ) &&
            [f.rttMs, f.latencyMs, f.memoryMb].every(
              (n) =>
                n === null ||
                (Number.isSafeInteger(n) && n >= 0 && n <= 2147483647),
            ) &&
            (f.bytes === null ||
              (Number.isSafeInteger(f.bytes) && f.bytes >= 0)) &&
            (f.batteryPct === null ||
              (Number.isFinite(f.batteryPct) &&
                f.batteryPct >= 0 &&
                f.batteryPct <= 100)),
        );
        const verdict = evaluateJourneyMeasurement({
          journey: command.journey,
          artifactHash: command.artifactHash,
          cohort: retained.cohort,
          thresholds: retained.thresholds,
          evidence: [f],
        });
        const a11yFailures = accessibilityFailures(retained.accessibility);
        const previous = await tx.lms_measurement_evidence.findFirst({
          where: {
            profile_id: command.profileId,
            journey: command.journey,
          },
          orderBy: { version_no: 'desc' },
          select: { id: true, version_no: true },
        });
        const receipt = nextEvidenceVersion(
          command.baseVersion,
          previous && { id: previous.id, version: previous.version_no },
        );
        const row = await tx.lms_measurement_evidence.create({
          data: {
            operation_id: 'lms.measurement.evidence.record',
            version_no: receipt.version,
            profile_id: command.profileId,
            journey: f.journey,
            artifact_hash: f.artifactHash,
            device_model: f.deviceModel,
            device_ram_mb: f.deviceRamMb,
            network_profile: f.networkProfile,
            downlink_kbps: f.downlinkKbps,
            rtt_ms: f.rttMs,
            bytes: f.bytes === null ? null : BigInt(f.bytes),
            latency_ms: f.latencyMs,
            memory_mb: f.memoryMb,
            battery_pct:
              f.batteryPct === null ? null : new Prisma.Decimal(f.batteryPct),
            accessibility_mode: f.accessibilityMode,
            accessibility_checks: {
              failures: a11yFailures,
              results: { ...retained.accessibility.results },
            },
            thresholds_version: f.thresholdsVersion,
            passed: verdict.verified && a11yFailures.length === 0,
            recorded_by_tool: retained.tool,
          },
        });
        return { ...receipt, id: row.id };
      },
      `lms-evidence-profile:${command.profileId}`,
    );
  }
}
