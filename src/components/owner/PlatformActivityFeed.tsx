import { useQuery } from "@tanstack/react-query";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BusinessIcon from "@mui/icons-material/Business";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import SettingsIcon from "@mui/icons-material/Settings";
import TimelineIcon from "@mui/icons-material/Timeline";
import { query } from "@/lib/supabase-query";
import { ActivityLogWithUser } from "@/types/database";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { formatDistanceToNow } from "date-fns";

export function PlatformActivityFeed() {
  const { data: activities, isLoading } = useQuery({
    queryKey: ["platform-audit-logs"],
    queryFn: async () => {
      const { data, error } = await (query
        .from("audit_logs"))
        .select("id, tenant_id, user_id, action, entity_type, entity_id, old_values, new_values, metadata, ip_address, user_agent, created_at")
        .order("created_at", { ascending: false })
        .limit(20);

      if (error) throw error;
      return (data || []).map((log: unknown) => ({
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
      return <BusinessIcon className="h-4 w-4" />;
    }
    if (entityType === "user" || entityType === "profile") {
      return <PeopleIcon className="h-4 w-4" />;
    }
    if (entityType === "school") {
      return <SchoolIcon className="h-4 w-4" />;
    }
    if (entityType === "subscription" || entityType === "payment") {
      return <AttachMoneyIcon className="h-4 w-4" />;
    }
    if (action.includes("config") || action.includes("setting")) {
      return <SettingsIcon className="h-4 w-4" />;
    }
    return <TimelineIcon className="h-4 w-4" />;
  };

  const getActivityColor = (action: string) => {
    if (action.includes("create")) return "text-green-600";
    if (action.includes("update")) return "text-blue-600";
    if (action.includes("delete")) return "text-red-600";
    if (action.includes("suspend") || action.includes("disable")) return "text-orange-600";
    return "text-muted-foreground";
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
        <ScrollArea className="h-[400px]">
          {isLoading ? (
            <div className="flex items-center justify-center h-32">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : !activities || activities.length === 0 ? (
            <div className="text-center py-8">
              <TimelineIcon className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-sm text-muted-foreground">No recent activity</p>
            </div>
          ) : (
            <div className="space-y-4">
              {activities.map((activity: ActivityLogWithUser, index: number) => (
                <div key={activity.id}>
                  <div className="flex items-start gap-3">
                    <div className="mt-1 flex-shrink-0">
                      <div className={`${getActivityColor(activity.action)}`}>
                        {getActivityIcon(activity.entity_type, activity.action)}
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className={`text-sm font-medium ${getActivityColor(activity.action)}`}>
                          {formatAction(activity.action)}
                        </span>
                        <Badge variant="outline" className="text-xs">
                          {formatEntityType(activity.entity_type)}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(activity.created_at), { addSuffix: true })}
                        </span>
                      </div>
                      {activity.metadata?.description && typeof activity.metadata.description === 'string' && (
                        <p className="text-sm text-muted-foreground">
                          {activity.metadata.description}
                        </p>
                      )}
                      {activity.tenant_id && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Tenant: {activity.tenant_id.substring(0, 8)}...
                        </p>
                      )}
                    </div>
                  </div>
                  {index < activities.length - 1 && <Separator className="mt-4" />}
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
