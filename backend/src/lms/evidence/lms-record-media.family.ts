import type { EvidenceTx } from './lms-evidence-contract';
import {
  NO_CONTENT,
  recordRefused,
  type FamilyRules,
  type RecordContent,
  type RecordScope,
} from './lms-record.family';
import { mediaLabels } from './lms-record-labels.helper';

const chain = (scope: RecordScope, content: RecordContent) => ({
  tenant_id: scope.tenantId,
  organization_id: scope.schoolId,
  material_id: content.material_id!,
  profile_id: content.profile_id!,
});

const latest = (tx: EvidenceTx, scope: RecordScope, content: RecordContent) =>
  tx.lms_media_representations.findFirst({
    where: chain(scope, content),
    orderBy: { version_no: 'desc' },
  });

/** The passed measurement that is still the newest of its journey. */
async function currentMeasurement(tx: EvidenceTx, id: string) {
  const row = await tx.lms_measurement_evidence.findFirst({ where: { id } });
  if (!row?.passed || row.bytes === null)
    recordRefused('LMS_MEDIA_MEASUREMENTS_NOT_AVAILABLE');
  const newest = await tx.lms_measurement_evidence.findFirst({
    where: { profile_id: row.profile_id, journey: row.journey },
    orderBy: { version_no: 'desc' },
    select: { id: true },
  });
  if (newest?.id !== id) recordRefused('LMS_MEDIA_MEASUREMENT_STALE');
  return row;
}

async function material(tx: EvidenceTx, scope: RecordScope, id: string) {
  const row = await tx.course_materials.findFirst({
    where: { tenant_id: scope.tenantId, organization_id: scope.schoolId, id },
    select: { id: true, material_type: true },
  });
  if (!row) recordRefused('LMS_MEDIA_MATERIAL_NOT_AVAILABLE');
  if (row.material_type === 'video') recordRefused('LMS_VIDEO_NOT_AVAILABLE');
  return row;
}

/**
 * J189 / feature 69 FR-004. Bytes and profile come from a retained measurement,
 * never from the form. PROVISIONAL: no download authority exists, so every
 * representation is recorded without download permission.
 */
export const mediaRules: FamilyRules = {
  async content(tx, scope, input) {
    const { material_id, measurement_id, codec, container } = input;
    const alternative = input.alternative_material_id;
    if (!material_id || !measurement_id || !codec || !container || !alternative)
      recordRefused('LMS_RECORD_INPUT_INVALID');
    await material(tx, scope, material_id);
    await material(tx, scope, alternative);
    if (alternative === material_id) recordRefused('LMS_RECORD_INPUT_INVALID');
    const measurement = await currentMeasurement(tx, measurement_id);
    return {
      ...NO_CONTENT,
      material_id,
      measurement_id,
      profile_id: measurement.profile_id,
      codec,
      container,
      alternative_material_id: alternative,
    };
  },
  subjectKey: (c) => `${c.material_id}:${c.profile_id}`,
  subjectPerson: () => null,
  async currentVersion(tx, scope, content) {
    return (await latest(tx, scope, content))?.version_no ?? 0;
  },
  async publish(tx, scope, content, action, version) {
    const set = action === 'set';
    const previous = await latest(tx, scope, content);
    if (!set && !previous?.measured_compatible)
      recordRefused('LMS_RECORD_NOTHING_TO_WITHDRAW');
    // The material and the measurement are read again at publication.
    if (set) await material(tx, scope, content.material_id!);
    const measured = set
      ? await currentMeasurement(tx, content.measurement_id!)
      : null;
    const row = await tx.lms_media_representations.create({
      data: {
        ...chain(scope, content),
        operation_id: 'lms.media.representation.record',
        version_no: version,
        codec: content.codec!,
        container: content.container!,
        measured_compatible: set,
        decode_cost_ok: set,
        byte_size: measured?.bytes ?? previous!.byte_size,
        alternative_ref: content.alternative_material_id,
        licence_download_allowed: false,
        privacy_download_allowed: false,
      },
    });
    return row.id;
  },
  labels: mediaLabels,
};
