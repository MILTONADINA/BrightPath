/**
 * Activity Feed
 * View recent activity across the school
 */

import HistoryIcon from "@mui/icons-material/History";
import { ErrorState } from "@/components/shared/ErrorState";
import PersonIcon from "@mui/icons-material/Person";
import EventIcon from "@mui/icons-material/Event";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useRecentActivities, getActivityIcon, getActivityColor } from "@/hooks/useActivityFeed";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface Activity { id: string; action: string; entity_type: string; created_at?: string | null; metadata?: { description?: string } | null; profiles?: { full_name?: string | null } | null; }

export default function ActivityFeed() {
  const { t } = useTranslation('pages');
  const { data: activities, isLoading, error: activitiesError } = useRecentActivities();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedActivities = (activities || []) as Activity[];
  const today = typedActivities.filter(a => a.created_at && new Date(a.created_at).toDateString() === new Date().toDateString());
  const entityTypes = [...new Set(typedActivities.map(a => a.entity_type))];

  return (
    <div className="space-y-6">
      <PageHeader title="Activity Feed" description="View recent activity across the school" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Activities</CardTitle>
            <HistoryIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedActivities.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Today</CardTitle>
            <EventIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{today.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Entity Types</CardTitle>
            <TrendingUpIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{entityTypes.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Users Active</CardTitle>
            <PersonIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{[...new Set(typedActivities.map(a => a.profiles?.full_name).filter(Boolean))].length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Recent Activity</CardTitle><CardDescription>Latest {typedActivities.length} actions</CardDescription></CardHeader>
        <CardContent>
          {typedActivities.length > 0 ? (
            <div className="space-y-4">
              {typedActivities.slice(0, 25).map((act) => (
                <div key={act.id} className="flex items-start gap-4 p-3 bg-gray-50 rounded-lg">
                  <div className="text-2xl">{getActivityIcon(act.action)}</div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className={`font-medium ${getActivityColor(act.action)}`}>{act.action.replace(/_/g, " ")}</span>
                      <Badge variant="outline">{act.entity_type}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{act.metadata?.description || act.profiles?.full_name || "System"}</p>
                    {act.created_at && <p className="text-xs text-muted-foreground mt-1">{format(new Date(act.created_at), "MMM d, yyyy h:mm a")}</p>}
                  </div>
                </div>
              ))}
            </div>
          ) : (<div className="text-center py-12 text-muted-foreground"><HistoryIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No recent activity</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
