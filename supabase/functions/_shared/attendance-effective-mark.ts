// The mark a report counts (features/feature-31-record-boundaries.md, rules
// 10-14): the highest correction version written for the entry's own school
// when one exists, the stored status otherwise. A correction never rewrites the
// stored mark, so a report that reads `status` alone prints the replaced value.
//
// The edge copy of the rule in
// backend/src/attendance/attendance-effective-mark.helper.ts: an edge function
// cannot import backend code. A read selects `organization_id` and
// CORRECTIONS_EMBED with the mark, and filters CORRECTIONS_TENANT by the
// caller's tenant because the service-role client bypasses RLS.

export const CORRECTIONS_EMBED =
  "attendance_entry_corrections(status, version_no, organization_id)";
export const CORRECTIONS_TENANT = "attendance_entry_corrections.tenant_id";

export interface CorrectionVersion {
  status: string;
  version_no: number;
  organization_id: string | null;
}

export interface MarkRow {
  status: string;
  organization_id?: string | null;
  attendance_entry_corrections?: CorrectionVersion[] | null;
}

export function withEffectiveMark<R extends MarkRow>(
  row: R,
): Omit<R, "attendance_entry_corrections"> {
  const { attendance_entry_corrections: versions, ...stored } = row;
  let latest: CorrectionVersion | null = null;
  for (const version of versions ?? []) {
    if (version.organization_id !== row.organization_id) continue;
    if (latest === null || version.version_no > latest.version_no) {
      latest = version;
    }
  }
  return latest === null ? stored : { ...stored, status: latest.status };
}
