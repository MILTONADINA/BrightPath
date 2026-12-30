import type { ReactElement } from "react";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import BlockIcon from "@mui/icons-material/Block";
import HistoryIcon from "@mui/icons-material/History";
import HourglassEmptyIcon from "@mui/icons-material/HourglassEmpty";
import SendIcon from "@mui/icons-material/Send";
import CancelOutlinedIcon from "@mui/icons-material/CancelOutlined";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import EventAvailableIcon from "@mui/icons-material/EventAvailable";
import type { Tone } from "./GraduationStatusChip";

interface StatusStyle {
  label: string;
  tone: Tone;
  icon: ReactElement;
}

export const STYLES: Record<string, StatusStyle> = {
  CLEARED: { label: "Cleared", tone: "success", icon: <CheckCircleOutlineIcon /> },
  OPEN: { label: "Open", tone: "warning", icon: <HourglassEmptyIcon /> },
  RESTRICTED: { label: "Restricted", tone: "error", icon: <BlockIcon /> },
  published: { label: "Published", tone: "success", icon: <EventAvailableIcon /> },
  superseded: { label: "Superseded", tone: "default", icon: <HistoryIcon /> },
  RESERVED: { label: "Reserved", tone: "info", icon: <EventAvailableIcon /> },
  CANCELLED: { label: "Cancelled", tone: "default", icon: <CancelOutlinedIcon /> },
  PRESENT: { label: "Present", tone: "success", icon: <CheckCircleOutlineIcon /> },
  NOT_PRESENT: { label: "Not present", tone: "default", icon: <CancelOutlinedIcon /> },
  ISSUED: { label: "Issued", tone: "success", icon: <CheckCircleOutlineIcon /> },
  SUPERSEDED: { label: "Superseded", tone: "default", icon: <HistoryIcon /> },
  REVOKED: { label: "Revoked", tone: "error", icon: <BlockIcon /> },
  QUEUED: { label: "Queued", tone: "info", icon: <HourglassEmptyIcon /> },
  DISPATCHED: { label: "Dispatched", tone: "success", icon: <SendIcon /> },
  WITHDRAWN: { label: "Withdrawn", tone: "default", icon: <CancelOutlinedIcon /> },
  DECLINED: { label: "Declined", tone: "default", icon: <CancelOutlinedIcon /> },
  EXPIRED: { label: "Expired", tone: "warning", icon: <HistoryIcon /> },
  valid: { label: "Valid", tone: "success", icon: <CheckCircleOutlineIcon /> },
  revoked: { label: "Revoked", tone: "error", icon: <BlockIcon /> },
  issuer_revoked: { label: "Issuer revoked", tone: "error", icon: <BlockIcon /> },
  invalid: { label: "Not valid", tone: "error", icon: <BlockIcon /> },
  unavailable: { label: "Check unavailable", tone: "warning", icon: <HelpOutlineIcon /> },
  not_found: { label: "Not found", tone: "default", icon: <HelpOutlineIcon /> },
};

export function graduationStatusLabel(status: string): string {
  return STYLES[status]?.label ?? status;
}
