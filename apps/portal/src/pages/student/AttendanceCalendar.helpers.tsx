/**
 * Helpers for AttendanceCalendar.
 * Extracted to keep the .tsx file as a component-only export
 * (required by react-refresh/only-export-components).
 */

import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import type { AttendanceStatus } from "@/lib/api/student-portal";

export function getStatusIcon(status: AttendanceStatus) {
  switch (status) {
    case "present":
      return <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
    case "absent":
      return <CancelIcon sx={{ height: 16, width: 16, color: 'error.main' }} />;
    case "late":
      return <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />;
    case "excused":
      return <ErrorIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />;
    default:
      return null;
  }
}
