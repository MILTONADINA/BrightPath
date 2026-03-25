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
import Box from "@mui/material/Box";

interface Activity { id: string; action: string; entity_type: string; created_at?: string | null; metadata?: { description?: string } | null; profiles?: { full_name?: string | null } | null; }

export default function ActivityFeed() {
  const { t } = useTranslation('pages');
  const { data: activities, isLoading, error: activitiesError } = useRecentActivities();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Activity Feed" description="View recent activity across the school" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Activities</CardTitle>
            <HistoryIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedActivities.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Today</CardTitle>
            <EventIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{today.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Entity Types</CardTitle>
            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{entityTypes.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Users Active</CardTitle>
            <PersonIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{[...new Set(typedActivities.map(a => a.profiles?.full_name).filter(Boolean))].length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Recent Activity</CardTitle><CardDescription>Latest {typedActivities.length} actions</CardDescription></CardHeader>
        <CardContent>
          {typedActivities.length > 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {typedActivities.slice(0, 25).map((act) => (
                <Box key={act.id} sx={{ display: 'flex', alignItems: 'flex-start', gap: 2, p: 1.5, bgcolor: 'gray.50', borderRadius: '8px' }}>
                  <Box sx={{ fontSize: '1.5rem' }}>{getActivityIcon(act.action)}</Box>
                  <Box sx={{ flex: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <span className={`font-medium ${getActivityColor(act.action)}`}>{act.action.replace(/_/g, " ")}</span>
                      <Badge variant="outline">{act.entity_type}</Badge>
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{act.metadata?.description || act.profiles?.full_name || "System"}</Box>
                    {act.created_at && <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>{format(new Date(act.created_at), "MMM d, yyyy h:mm a")}</Box>}
                  </Box>
                </Box>
              ))}
            </Box>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><HistoryIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No recent activity</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
