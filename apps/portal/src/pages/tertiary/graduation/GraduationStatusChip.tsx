/**
 * Status shown as text plus icon (never colour alone, WCAG 2.2 AA 1.4.1).
 * Unknown values render neutrally with their raw text.
 */
import Chip from "@mui/material/Chip";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";
import { STYLES } from "./GraduationStatusChip.helpers";

export type Tone = "success" | "error" | "warning" | "info" | "default";

export function GraduationStatusChip({ status }: { status: string }) {
  const style = STYLES[status] ?? {
    label: status,
    tone: "default" as Tone,
    icon: <HelpOutlineIcon />,
  };
  return (
    <Chip
      size="small"
      variant="outlined"
      color={style.tone}
      icon={style.icon}
      label={style.label}
      sx={{ fontWeight: 500 }}
    />
  );
}
