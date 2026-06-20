/**
 * Helpers for MaintenanceTabContent.
 * Extracted to keep the .tsx file as a component-only export
 * (required by react-refresh/only-export-components).
 */

import { Badge } from "@/components/ui/badge";
import ApartmentIcon from "@mui/icons-material/Apartment";
import ConstructionIcon from "@mui/icons-material/Construction";
import LightbulbIcon from "@mui/icons-material/Lightbulb";
import ThermostatIcon from "@mui/icons-material/Thermostat";
import WaterDropIcon from "@mui/icons-material/WaterDrop";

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
      return <WaterDropIcon sx={{ height: 16, width: 16 }} />;
    case "hvac":
      return <ThermostatIcon sx={{ height: 16, width: 16 }} />;
    case "structural":
      return <ApartmentIcon sx={{ height: 16, width: 16 }} />;
    default:
      return <ConstructionIcon sx={{ height: 16, width: 16 }} />;
  }
}
