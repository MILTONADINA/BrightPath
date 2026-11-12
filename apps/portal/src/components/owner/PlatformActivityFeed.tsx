import { useQuery } from "@tanstack/react-query";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BusinessIcon from "@mui/icons-material/Business";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import SettingsIcon from "@mui/icons-material/Settings";
import TimelineIcon from "@mui/icons-material/Timeline";
import { fetchPlatformAuditLogs } from "@/lib/api/platform";
import { ActivityLogWithUser } from "@/types/database";
import { Box } from "@mui/material";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { formatDistanceToNow } from "date-fns";

/** The audit row's free-form metadata may carry a human-readable description. */
function activityDescription(metadata: unknown): string | undefined {
  if (!metadata || typeof metadata !== "object") return undefined;
  const description = (metadata as Record<string, unknown>).description;
  return typeof description === "string" && description ? description : undefined;
}

export function PlatformActivityFeed() {
  const { data: activities, isLoading } = useQuery({
    queryKey: ["platform-audit-logs"],
    queryFn: async () => {
      const logs = await fetchPlatformAuditLogs(20);
      return logs.map((log) => ({
        id: log.id,
        action: log.action,
        entity_type: log.entity_type,
        entity_id: log.entity_id,
        user_id: log.user_id,
        tenant_id: log.tenant_id,
        metadata: (log.metadata || {}) as { description?: string } & Record<string, unknown>,
        created_at: log.created_at,
      })) as ActivityLogWithUser[];
    },
  });

  const getActivityIcon = (entityType: string, action: string) => {
    if (entityType === "organization" || entityType === "tenant") {
      return <BusinessIcon sx={{ height: 16, width: 16 }} />;
    }
    if (entityType === "user" || entityType === "profile") {
      return <PeopleIcon sx={{ height: 16, width: 16 }} />;
    }
    if (entityType === "school") {
      return <SchoolIcon sx={{ height: 16, width: 16 }} />;
    }
    if (entityType === "subscription" || entityType === "payment") {
      return <AttachMoneyIcon sx={{ height: 16, width: 16 }} />;
    }
    if (action.includes("config") || action.includes("setting")) {
      return <SettingsIcon sx={{ height: 16, width: 16 }} />;
    }
    return <TimelineIcon sx={{ height: 16, width: 16 }} />;
  };

  const getActivityColor = (action: string) => {
    if (action.includes("create")) return "success.main";
    if (action.includes("update")) return "primary.main";
    if (action.includes("delete")) return "error.main";
    if (action.includes("suspend") || action.includes("disable")) return "warning.main";
    return "text.secondary";
  };

  const formatAction = (action: string) => {
    return action
      .replace(/_/g, " ")
      .replace(/\b\w/g, (l) => l.toUpperCase());
  };

  const formatEntityType = (entityType: string) => {
    return entityType
      .replace(/_/g, " ")
      .replace(/\b\w/g, (l) => l.toUpperCase());
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent Activity</CardTitle>
        <CardDescription>
          Latest platform events and changes across all organizations
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ScrollArea sx={{ height: '400px' }}>
          {isLoading ? (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 128 }}>
              <Box sx={{ animation: 'spin 1s linear infinite', borderRadius: '50%', height: 32, width: 32, borderBottom: 2, borderColor: 'primary.main' }} />
            </Box>
          ) : !activities || activities.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 4 }}>
              <TimelineIcon sx={{ height: 48, width: 48, color: 'text.secondary', mx: 'auto', mb: 2 }} />
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>No recent activity</Box>
            </Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {activities.map((activity: ActivityLogWithUser, index: number) => (
                <Box key={activity.id}>
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                    <Box sx={{ mt: 0.5, flexShrink: 0 }}>
                      <Box sx={{ color: getActivityColor(activity.action) }}>
                        {getActivityIcon(activity.entity_type, activity.action)}
                      </Box>
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5, flexWrap: 'wrap' }}>
                        <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500, color: getActivityColor(activity.action) }}>
                          {formatAction(activity.action)}
                        </Box>
                        <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
                          {formatEntityType(activity.entity_type)}
                        </Badge>
                        <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          {formatDistanceToNow(new Date(activity.created_at), { addSuffix: true })}
                        </Box>
                      </Box>
                      {activityDescription(activity.metadata) && (
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {activityDescription(activity.metadata)}
                        </Box>
                      )}
                      {activity.tenant_id && (
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                          Tenant: {activity.tenant_id.substring(0, 8)}...
                        </Box>
                      )}
                    </Box>
                  </Box>
                  {index < activities.length - 1 && <Separator sx={{ mt: 2 }} />}
                </Box>
              ))}
            </Box>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
