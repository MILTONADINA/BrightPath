/**
 * Status display helpers for DeploymentReadinessPanel
 */
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import WarningIcon from "@mui/icons-material/Warning";
import { Badge } from "@/components/ui/badge";

export function getStatusIcon(status: string) {
  switch (status) {
    case "pass":
      return <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main' }} />;
    case "warning":
      return <WarningIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />;
    case "fail":
      return <CancelIcon sx={{ height: 20, width: 20, color: 'error.main' }} />;
    default:
      return null;
  }
}

export function getStatusBadge(status: string) {
  const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
    pass: "default",
    warning: "secondary",
    fail: "destructive",
  };

  return (
    <Badge variant={variants[status] || "outline"}>
      {status.toUpperCase()}
    </Badge>
  );
}
