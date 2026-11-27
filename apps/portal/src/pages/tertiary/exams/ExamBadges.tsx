/** Text-plus-icon status badges for feature 87 periods and registrations. */
import Chip from "@mui/material/Chip";
import EditNoteIcon from "@mui/icons-material/EditNote";
import PublishedWithChangesIcon from "@mui/icons-material/PublishedWithChanges";
import CancelOutlinedIcon from "@mui/icons-material/CancelOutlined";
import HistoryIcon from "@mui/icons-material/History";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import HourglassEmptyIcon from "@mui/icons-material/HourglassEmpty";
import DoNotDisturbIcon from "@mui/icons-material/DoNotDisturb";
import EventBusyIcon from "@mui/icons-material/EventBusy";
import AutorenewIcon from "@mui/icons-material/Autorenew";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import { periodStatusLabel, registrationStatusLabel } from "@/lib/api/tertiary-exams-core";

export function PeriodStatusBadge({ status }: { status: string }) {
  const label = periodStatusLabel(status);
  if (status === "published") {
    return <Chip icon={<PublishedWithChangesIcon />} label={label} color="success" variant="outlined" />;
  }
  if (status === "draft") return <Chip icon={<EditNoteIcon />} label={label} variant="outlined" />;
  if (status === "cancelled") return <Chip icon={<CancelOutlinedIcon />} label={label} variant="outlined" />;
  return <Chip icon={<HistoryIcon />} label={label} variant="outlined" />;
}

const REGISTRATION_ICONS: Record<string, JSX.Element> = {
  pending: <HourglassEmptyIcon />,
  approved: <CheckCircleIcon />,
  denied: <DoNotDisturbIcon />,
  cancelled: <CancelOutlinedIcon />,
  expired: <EventBusyIcon />,
  corrected: <AutorenewIcon />,
};

export function RegistrationStatusChip({ status }: { status: string }) {
  return (
    <Chip
      size="small"
      icon={REGISTRATION_ICONS[status] ?? <HelpOutlineIcon />}
      label={registrationStatusLabel(status)}
      color={status === "approved" ? "success" : "default"}
      variant="outlined"
    />
  );
}
