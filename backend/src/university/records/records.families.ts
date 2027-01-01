/** J150, J151, J155, J156: the four records and who the school named for each. */
import { createHash } from 'node:crypto';
import type { ApproverFamily } from '../../approver-grants/approver-families';

export const RECORD_FAMILIES = [
  'lecturer_qualification',
  'delivery_provider',
  'achievement_evidence',
  'prerequisite_waiver',
] as const;
export type RecordFamily = (typeof RECORD_FAMILIES)[number];

export const RECORD_APPROVERS: Record<RecordFamily, ApproverFamily> = {
  lecturer_qualification: 'university.qualification_verification',
  delivery_provider: 'university.provider_admission',
  achievement_evidence: 'university.prior_achievement',
  prerequisite_waiver: 'university.waivers',
};

export const isRecordFamily = (value: unknown): value is RecordFamily =>
  RECORD_FAMILIES.some((family) => family === value);

/** One stable id per subject of a school, so its versions are counted. */
export function recordSubjectId(
  organizationId: string,
  family: RecordFamily,
  parts: readonly (string | number)[],
): string {
  const hex = createHash('sha256')
    .update(JSON.stringify([organizationId, family, ...parts]))
    .digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
