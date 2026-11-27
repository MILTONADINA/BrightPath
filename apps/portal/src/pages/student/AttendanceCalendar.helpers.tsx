/**
 * Helpers for AttendanceCalendar.
 * Extracted to keep the .tsx file as a component-only export
 * (required by react-refresh/only-export-components).
 */

import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import TimelapseIcon from "@mui/icons-material/Timelapse";
/**
 * `status` is the backend's wire string, not this build's enum: a status a newer
 * backend writes renders with its raw label and no icon instead of hiding the
 * day (tests/pages/attendance-excused-and-unknown.test.tsx).
 */
export function getStatusIcon(status: string) {
  switch (status) {
    case "present":
      return <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
    case "absent":
      return <CancelIcon sx={{ height: 16, width: 16, color: 'error.main' }} />;
    case "late":
      return <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />;
    case "excused":
      return <ErrorIcon sx={{ height: 16, width: 16, color: 'info.main' }} />;
    case "half_day":
      return <TimelapseIcon sx={{ height: 16, width: 16, color: 'warning.dark' }} />;
    default:
      return null;
  }
}

export function attendanceStatusLabel(status: string): string {
  return status === "half_day" ? "Half day" : status;
}

export function attendanceBadgeVariant(status: string) {
  if (status === "present") return "default";
  if (status === "absent") return "destructive";
  if (status === "late" || status === "half_day") return "secondary";
  return "outline";
}
