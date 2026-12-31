import {
  effectiveEntry,
  type StoredMark,
} from './attendance-effective-mark.helper';
import type { AttendanceSessionView } from './attendance-sessions.service';

/** Shape a single attendance_records row into the portal session view. */
export function mapAttendanceSessionView(
  row: {
    id: string;
    date: Date;
    created_at: Date;
    organization_id: string | null;
    attendance_entries: StoredMark[];
  },
  section: { id: string; name: string } | null,
  markerName: string | null,
): AttendanceSessionView {
  return {
    id: row.id,
    date: row.date.toISOString(),
    session_type: null,
    created_at: row.created_at.toISOString(),
    class_sections: section,
    courses: null,
    profiles: { full_name: markerName },
    attendance_records: row.attendance_entries.map((e) => ({
      status: effectiveEntry(e, row.organization_id).status,
    })),
  };
}
