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

export interface MediaCommand extends EvidenceCommand {
  materialId: string;
  profileId: string;
  artifactHash: string;
  measurementId: string;
}
export interface MeasuredRepresentation {
  tenantId: string;
  organizationId: string;
  materialId: string;
  profileId: string;
  artifactHash: string;
  measurementId: string;
  preparedBy: string;
  codec: string;
  container: string;
  byteSize: bigint;
  decodeCostOk: boolean;
  compatible: boolean;
  alternativeRef: string;
  licenceDownloadAllowed: boolean;
  privacyDownloadAllowed: boolean;
  downloadExpiresAt: Date | null;
  storageAuthorityRef: string | null;
}
/** Verification pipeline resolves exact current material bytes/version, decoder
 * measurement and approved licensing/privacy/alternative references. All are
 * server-derived, not knobs a caller can label verified.
 */
export interface LmsMediaRepresentationSource {
  resolve(
    tx: EvidenceTx,
    actor: EvidenceActor,
    command: MediaCommand,
  ): Promise<MeasuredRepresentation | null>;
}
export const noMediaRepresentationSource: LmsMediaRepresentationSource = {
  resolve: () => Promise.resolve(null),
};

export class LmsMediaRepresentationLifecycleService {
  constructor(
    private readonly writer: LmsEvidenceWriter,
    private readonly source: LmsMediaRepresentationSource = noMediaRepresentationSource,
  ) {}

  record(actor: EvidenceActor, command: MediaCommand) {
    return this.writer.write(
      'media',
      actor,
      command,
      async (tx) => {
        const material = await tx.course_materials.findFirst({
          where: {
            tenant_id: actor.tenantId,
            organization_id: command.organizationId,
            id: command.materialId,
          },
          select: { id: true, material_type: true },
        });
        if (!material) evidenceRefused('LMS_MEDIA_MATERIAL_NOT_AVAILABLE');
        if (material.material_type === 'video')
          evidenceRefused('LMS_VIDEO_NOT_AVAILABLE');
        const rep = await this.source.resolve(tx, actor, command);
        if (!rep) evidenceRefused('LMS_MEDIA_MEASUREMENTS_NOT_AVAILABLE');
        if (
          rep.tenantId !== actor.tenantId ||
          rep.organizationId !== command.organizationId ||
          rep.materialId !== command.materialId ||
          rep.profileId !== command.profileId ||
          rep.artifactHash !== command.artifactHash ||
          rep.measurementId !== command.measurementId ||
          rep.preparedBy !== command.preparedBy
        )
          evidenceRefused('LMS_MEDIA_BINDING_INVALID');
        requireEvidenceInput(
          rep.codec.trim().length > 0 &&
            rep.codec.length <= 16 &&
            rep.container.trim().length > 0 &&
            rep.container.length <= 16 &&
            rep.profileId.trim().length > 0 &&
            rep.profileId.length <= 64 &&
            /^[0-9a-f]{64}$/.test(rep.artifactHash) &&
            rep.byteSize > 0n &&
            rep.byteSize <= BigInt(Number.MAX_SAFE_INTEGER) &&
            rep.alternativeRef.trim().length > 0 &&
            rep.alternativeRef.length <= 128,
        );
        const measurement = await tx.lms_measurement_evidence.findFirst({
          where: {
            id: rep.measurementId,
            profile_id: rep.profileId,
            artifact_hash: rep.artifactHash,
          },
          select: {
            passed: true,
            bytes: true,
            journey: true,
            version_no: true,
          },
        });
        if (
          !measurement?.passed ||
          measurement.bytes !== rep.byteSize ||
          !rep.compatible ||
          !rep.decodeCostOk
        )
          evidenceRefused('LMS_MEDIA_MEASUREMENTS_NOT_AVAILABLE');
        const latest = await tx.lms_measurement_evidence.findFirst({
          where: {
            profile_id: rep.profileId,
            journey: measurement.journey,
          },
          orderBy: { version_no: 'desc' },
          select: { id: true },
        });
        if (latest?.id !== rep.measurementId)
          evidenceRefused('LMS_MEDIA_MEASUREMENT_STALE');
        if (
          rep.licenceDownloadAllowed &&
          rep.privacyDownloadAllowed &&
          (!rep.downloadExpiresAt ||
            !Number.isFinite(rep.downloadExpiresAt.getTime()) ||
            rep.downloadExpiresAt.getTime() <= Date.now() ||
            !rep.storageAuthorityRef?.trim())
        )
          evidenceRefused('LMS_MEDIA_DOWNLOAD_AUTHORITY_INVALID');
        const scope = {
          tenant_id: actor.tenantId,
          organization_id: command.organizationId,
          material_id: command.materialId,
          profile_id: command.profileId,
        };
        const previous = await tx.lms_media_representations.findFirst({
          where: scope,
          orderBy: { version_no: 'desc' },
          select: { id: true, version_no: true },
        });
        const receipt = nextEvidenceVersion(
          command.baseVersion,
          previous && { id: previous.id, version: previous.version_no },
        );
        const row = await tx.lms_media_representations.create({
          data: {
            ...scope,
            operation_id: 'lms.media.representation.record',
            version_no: receipt.version,
            codec: rep.codec,
            container: rep.container,
            measured_compatible: rep.compatible,
            decode_cost_ok: rep.decodeCostOk,
            byte_size: rep.byteSize,
            alternative_ref: rep.alternativeRef,
            licence_download_allowed: rep.licenceDownloadAllowed,
            privacy_download_allowed: rep.privacyDownloadAllowed,
            download_expires_at: rep.downloadExpiresAt,
            storage_authority_ref: rep.storageAuthorityRef,
          },
        });
        return { ...receipt, id: row.id };
      },
      `lms-evidence-profile:${command.profileId}`,
    );
  }
}
