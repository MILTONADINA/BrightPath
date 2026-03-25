import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import TimelineIcon from "@mui/icons-material/Timeline";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import SchoolIcon from "@mui/icons-material/School";
import EventAvailableIcon from "@mui/icons-material/EventAvailable";
import DescriptionIcon from "@mui/icons-material/Description";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import { formatDistanceToNow } from "date-fns";
import { useStudentActivities } from "@/hooks/useStudents";
import type { ActivityItem } from "@/hooks/useStudents";
import { Box } from "@mui/material";

interface StudentActivityLogProps {
  studentId: string;
}

export function StudentActivityLog({ studentId }: StudentActivityLogProps) {
  // Use the new hook for data fetching
  const { data: activities, isLoading } = useStudentActivities(studentId);

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle sx={{ fontSize: '1.125rem', fontWeight: 500 }}>Activity Log</CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 2 }}>
            {/* TODO: loading loading-spinner loading-md - DaisyUI/Tailwind spinner class, use MUI CircularProgress */}
            <Box component="span" sx={{ display: 'inline-block', width: 24, height: 24, border: '3px solid', borderColor: 'primary.light', borderTopColor: 'primary.main', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
          </Box>
        </CardContent>
      </Card>
    );
  }

  // Helper to determine icon based on activity type
  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'grade':
        return <SchoolIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />;
      case 'payment':
        return <CreditCardIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
      case 'attendance':
        return <EventAvailableIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />;
      case 'assignment':
        return <DescriptionIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />;
      case 'status_change':
        return <CheckCircleOutlineIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />;
      default:
        return <TimelineIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />;
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ fontSize: '1.125rem', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 1 }}>
          <TimelineIcon sx={{ height: 20, width: 20 }} />
          Recent Activity
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea sx={{ height: '400px', width: '100%', pr: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {activities?.length === 0 ? (
              <Box component="p" sx={{ textAlign: 'center', color: 'text.secondary', py: 2 }}>No recent activity found.</Box>
            ) : (
              activities?.map((activity: ActivityItem) => (
                <Box key={activity.id} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, pb: 1.5, borderBottom: 1, borderColor: 'divider', '&:last-child': { borderBottom: 0, pb: 0 } }}>
                  <Box sx={{ mt: 0.5, bgcolor: 'action.hover', p: 1, borderRadius: '50%' }}>
                    {getActivityIcon(activity.type)}
                  </Box>
                  <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                    <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, lineHeight: 1 }}>
                      {activity.description}
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', fontSize: '0.75rem', color: 'text.secondary', gap: 1 }}>
                       <AccessTimeIcon sx={{ height: 12, width: 12 }} />
                       {formatDistanceToNow(new Date(activity.timestamp), { addSuffix: true })}
                    </Box>
                    {activity.score && (
                       <Box component="p" sx={{ fontSize: '0.75rem', fontWeight: 500, color: 'primary.main' }}>Score: {activity.score}</Box>
                    )}
                    {activity.amount && (
                       <Box component="p" sx={{ fontSize: '0.75rem', fontWeight: 500, color: 'success.main' }}>Amount: {activity.amount}</Box>
                    )}
                  </Box>
                </Box>
              ))
            )}
          </Box>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
