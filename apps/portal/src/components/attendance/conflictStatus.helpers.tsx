import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import TimelapseIcon from "@mui/icons-material/Timelapse";
import { Badge } from "@/components/ui/badge";
import { ATTENDANCE_STATUS_VALUES, attendanceStatusDisplay } from "@/lib/constants/attendance";

const ICON_SX = { height: 16, width: 16 } as const;

/** Icon for every recordable status; null only for an unknown wire status. */
export function conflictStatusIcon(status: string) {
  switch (status) {
    case ATTENDANCE_STATUS_VALUES.PRESENT: return <CheckCircleIcon sx={{ ...ICON_SX, color: 'success.main' }} />;
    case ATTENDANCE_STATUS_VALUES.ABSENT: return <CancelIcon sx={{ ...ICON_SX, color: 'error.main' }} />;
    case ATTENDANCE_STATUS_VALUES.LATE: return <AccessTimeIcon sx={{ ...ICON_SX, color: 'warning.main' }} />;
    case ATTENDANCE_STATUS_VALUES.HALF_DAY: return <TimelapseIcon sx={{ ...ICON_SX, color: 'warning.dark' }} />;
    case ATTENDANCE_STATUS_VALUES.EXCUSED: return <ErrorIcon sx={{ ...ICON_SX, color: 'info.main' }} />;
    default: return null;
  }
}

const badgeVariant = (status: string) => {
  if (status === ATTENDANCE_STATUS_VALUES.PRESENT) return "default";
  if (status === ATTENDANCE_STATUS_VALUES.ABSENT) return "destructive";
  if (status === ATTENDANCE_STATUS_VALUES.LATE || status === ATTENDANCE_STATUS_VALUES.HALF_DAY) return "secondary";
  return "outline";
};

export function conflictStatusBadge(status: string) {
  return (
    <Badge variant={badgeVariant(status)} sx={{ fontSize: '0.75rem' }}>
      {attendanceStatusDisplay(status)}
    </Badge>
  );
}
