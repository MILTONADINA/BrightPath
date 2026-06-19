import { Badge } from "@/components/ui/badge";

/**
 * Priority badge for a student announcement.
 * Extracted from StudentAnnouncements.tsx to keep that page under the portal
 * 300-line limit (god-files guard) while adding error-state handling (F-027).
 */
export function getPriorityBadge(priority?: string) {
  switch (priority) {
    case "urgent":
      return <Badge variant="destructive">Urgent</Badge>;
    case "high":
      return <Badge variant="default">High Priority</Badge>;
    case "normal":
      return <Badge variant="secondary">Normal</Badge>;
    default:
      return null;
  }
}
