/**
 * Helpers for ITTabContent.
 * Extracted to keep the .tsx file as a component-only export
 * (required by react-refresh/only-export-components).
 */

import { Badge } from "@/components/ui/badge";
import DesktopWindowsIcon from "@mui/icons-material/DesktopWindows";
import HelpIcon from "@mui/icons-material/Help";
import LaptopIcon from "@mui/icons-material/Laptop";
import SecurityIcon from "@mui/icons-material/Security";
import WifiIcon from "@mui/icons-material/Wifi";

// NOTE: ServerIcon is referenced in original but not imported from MUI.
declare const ServerIcon: React.ComponentType<{ sx?: object }>;

export function getStatusBadge(status: string) {
  switch (status) {
    case "resolved": return <Badge sx={{ bgcolor: 'success.light', color: 'success.main' }}>Resolved</Badge>;
    case "in_progress": return <Badge sx={{ bgcolor: 'primary.light', color: 'primary.main' }}>In Progress</Badge>;
    case "open": return <Badge sx={{ bgcolor: 'warning.light', color: 'warning.main' }}>Open</Badge>;
    case "on_hold": return <Badge sx={{ bgcolor: 'grey.100', color: 'text.primary' }}>On Hold</Badge>;
    default: return <Badge variant="secondary">{status}</Badge>;
  }
}

export function getPriorityBadge(priority: string) {
  switch (priority) {
    case "critical": return <Badge variant="destructive">Critical</Badge>;
    case "high": return <Badge sx={{ bgcolor: 'warning.light', color: 'warning.main' }}>High</Badge>;
    case "normal": return <Badge variant="outline">Normal</Badge>;
    case "low": return <Badge variant="secondary">Low</Badge>;
    default: return <Badge variant="outline">{priority}</Badge>;
  }
}

export function getCategoryIcon(category: string) {
  switch (category) {
    case "hardware": return <LaptopIcon sx={{ height: 16, width: 16 }} />;
    case "network": return <WifiIcon sx={{ height: 16, width: 16 }} />;
    case "software": return <DesktopWindowsIcon sx={{ height: 16, width: 16 }} />;
    case "security": return <SecurityIcon sx={{ height: 16, width: 16 }} />;
    case "server": return <ServerIcon sx={{ height: 16, width: 16 }} />;
    default: return <HelpIcon sx={{ height: 16, width: 16 }} />;
  }
}
