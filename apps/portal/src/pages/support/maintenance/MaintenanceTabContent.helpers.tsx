/**
 * Helpers for MaintenanceTabContent.
 * Extracted to keep the .tsx file as a component-only export
 * (required by react-refresh/only-export-components).
 */

import { Badge } from "@/components/ui/badge";
import ApartmentIcon from "@mui/icons-material/Apartment";
import ConstructionIcon from "@mui/icons-material/Construction";
import LightbulbIcon from "@mui/icons-material/Lightbulb";

// NOTE: Droplets and ThermometerSun are referenced in original but not imported from MUI.
declare const Droplets: React.ComponentType<{ sx?: object }>;
declare const ThermometerSun: React.ComponentType<{ sx?: object }>;

export function getStatusBadge(status: string) {
  switch (status) {
    case "completed":
      return <Badge sx={{ bgcolor: 'success.light', color: 'success.main' }}>Completed</Badge>;
    case "in_progress":
      return <Badge sx={{ bgcolor: 'primary.light', color: 'primary.main' }}>In Progress</Badge>;
    case "pending":
      return <Badge sx={{ bgcolor: 'warning.light', color: 'warning.main' }}>Pending</Badge>;
    case "on_hold":
      return <Badge sx={{ bgcolor: 'grey.100', color: 'text.primary' }}>On Hold</Badge>;
    default:
      return <Badge variant="secondary">{status}</Badge>;
  }
}

export function getPriorityBadge(priority: string) {
  switch (priority) {
    case "urgent":
      return <Badge variant="destructive">Urgent</Badge>;
    case "high":
      return <Badge sx={{ bgcolor: 'warning.light', color: 'warning.main' }}>High</Badge>;
    case "normal":
      return <Badge variant="outline">Normal</Badge>;
    case "low":
      return <Badge variant="secondary">Low</Badge>;
    default:
      return <Badge variant="outline">{priority}</Badge>;
  }
}

export function getCategoryIcon(category: string) {
  switch (category) {
    case "electrical":
      return <LightbulbIcon sx={{ height: 16, width: 16 }} />;
    case "plumbing":
      return <Droplets sx={{ height: 16, width: 16 }} />;
    case "hvac":
      return <ThermometerSun sx={{ height: 16, width: 16 }} />;
    case "structural":
      return <ApartmentIcon sx={{ height: 16, width: 16 }} />;
    default:
      return <ConstructionIcon sx={{ height: 16, width: 16 }} />;
  }
}
