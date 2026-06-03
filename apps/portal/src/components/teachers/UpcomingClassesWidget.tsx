import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import PlaceIcon from "@mui/icons-material/Place";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { fetchUpcomingClassesToday } from "@/lib/api/teacher";
import { useAuth } from "@/contexts/AuthContext";
import { Box } from "@mui/material";

export function UpcomingClassesWidget() {
  const { user } = useAuth();
  
  const { data: upcomingClasses = [], isLoading } = useQuery({
    queryKey: ["teacher-upcoming-classes", user?.id],
    queryFn: () => fetchUpcomingClassesToday(),
    enabled: !!user?.id
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent sx={{ p: 2, textAlign: 'center' }}>Loading schedule...</CardContent>
      </Card>
    );
  }

  const isClassNow = (start: string, end: string) => {
    const now = new Date();
    const currentTime = now.toLocaleTimeString('en-US', { hour12: false });
    return currentTime >= start && currentTime <= end;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <AccessTimeIcon sx={{ height: 20, width: 20 }} />
          Upcoming Classes
        </CardTitle>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {upcomingClasses.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 2, color: 'text.secondary' }}>No upcoming classes today</Box>
        ) : (
          upcomingClasses.map((cls) => {
            const active = isClassNow(cls.start_time, cls.end_time);
            return (
              <Box
                key={cls.id}
                sx={{
                  p: 1.5, border: 1, borderRadius: 2,
                  borderColor: active ? 'primary.main' : 'divider',
                  bgcolor: active ? 'primary.light' : 'transparent',
                  opacity: active ? 0.95 : 1,
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 1 }}>
                  <div>
                    <Box component="p" sx={{ fontWeight: 600 }}>{cls.subject?.name || "Unknown Subject"}</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{cls.class?.name || "Unknown Class"}</Box>
                  </div>
                  {active && (
                    <Badge variant="default" sx={{ animation: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite' }}>
                      Now
                    </Badge>
                  )}
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, fontSize: '0.875rem', color: 'text.secondary' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <AccessTimeIcon sx={{ height: 12, width: 12 }} />
                    {cls.start_time.slice(0, 5)} - {cls.end_time.slice(0, 5)}
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <PlaceIcon sx={{ height: 12, width: 12 }} />
                    {cls.room || "No Room"}
                  </Box>
                </Box>
              </Box>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}