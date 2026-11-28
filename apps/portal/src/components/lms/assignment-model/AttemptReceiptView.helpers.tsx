import type { ReactElement } from "react";
import EditNoteIcon from "@mui/icons-material/EditNote";
import TaskAltIcon from "@mui/icons-material/TaskAlt";
import UndoIcon from "@mui/icons-material/Undo";
import HistoryIcon from "@mui/icons-material/History";
import BuildIcon from "@mui/icons-material/Build";

export const STATE_LABELS: Record<string, { label: string; icon: ReactElement }> = {
  draft: { label: "Draft", icon: <EditNoteIcon fontSize="small" /> },
  submitted: { label: "Submitted", icon: <TaskAltIcon fontSize="small" /> },
  withdrawn: { label: "Withdrawn", icon: <UndoIcon fontSize="small" /> },
  superseded: { label: "Superseded", icon: <HistoryIcon fontSize="small" /> },
  corrected: { label: "Corrected", icon: <BuildIcon fontSize="small" /> },
};

export function attemptStateLabel(state: string): string {
  return STATE_LABELS[state]?.label ?? "Unknown state";
}
