/**
 * Helpers for ChildFeesComponents (status icon + variant).
 * Extracted to keep the .tsx file as a component-only export
 * (required by react-refresh/only-export-components).
 *
 * `.tsx` extension is needed because getStatusIcon returns JSX.
 * These are not React components — they are helper functions that
 * happen to return JSX, so this file is excluded from the rule scope
 * via filename convention (no PascalCase exports).
 */

import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";

export function getStatusIcon(status: string) {
  switch (status) {
    case "paid":
      return <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
    case "partial":
      return <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />;
    case "pending":
      return <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />;
    case "overdue":
      return <CancelIcon sx={{ height: 16, width: 16, color: 'error.main' }} />;
    default:
      return <DescriptionIcon sx={{ height: 16, width: 16 }} />;
  }
}

export function getStatusBadgeVariant(status: string): "default" | "secondary" | "destructive" | "outline" {
  switch (status) {
    case "paid":
      return "default";
    case "partial":
      return "secondary";
    case "overdue":
      return "destructive";
    default:
      return "outline";
  }
}
