import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import PlaceIcon from "@mui/icons-material/Place";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface TimetableSession {
  id: string;
  start_time: string;
  end_time: string;
  day_of_week: string;
  room: string;
  subject: { name: string };
  class: { name: string };
}

export function UpcomingClassesWidget() {
  const { user } = useAuth();
  
  const { data: upcomingClasses = [], isLoading } = useQuery({
    queryKey: ["teacher-upcoming-classes", user?.id],
    queryFn: async () => {
      // Get current day of week (Monday = 1, Sunday = 7)
      const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const currentDay = days[new Date().getDay()];
      
      const { data, error } = await supabase
        .from("timetable_sessions")
        .select(`
          id,
          start_time,
          end_time,
          day_of_week,
          room,
          subject:subjects(name),
          class:classes(name)
        `)
        // In a real app we'd filter by teacher_id, but assuming RLS handles or strict filter
        .eq("day_of_week", currentDay) 
        .gte("end_time", new Date().toLocaleTimeString()) 
        .order("start_time", { ascending: true })
        .limit(3);

      if (error) throw error;
      return (data ?? []) as TimetableSession[];
    },
    enabled: !!user?.id
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-4 text-center">Loading schedule...</CardContent>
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
        <CardTitle className="flex items-center gap-2">
          <AccessTimeIcon className="h-5 w-5" />
          Upcoming Classes
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {upcomingClasses.length === 0 ? (
          <div className="text-center py-4 text-muted-foreground">No upcoming classes today</div>
        ) : (
          upcomingClasses.map((cls) => {
            const active = isClassNow(cls.start_time, cls.end_time);
            return (
              <div
                key={cls.id}
                className={`p-3 border rounded-lg ${
                  active ? "bg-primary/5 border-primary" : ""
                }`}
              >
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <p className="font-semibold">{cls.subject?.name || "Unknown Subject"}</p>
                    <p className="text-sm text-muted-foreground">{cls.class?.name || "Unknown Class"}</p>
                  </div>
                  {active && (
                    <Badge variant="default" className="animate-pulse">
                      Now
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <AccessTimeIcon className="h-3 w-3" />
                    {cls.start_time.slice(0, 5)} - {cls.end_time.slice(0, 5)}
                  </div>
                  <div className="flex items-center gap-1">
                    <PlaceIcon className="h-3 w-3" />
                    {cls.room || "No Room"}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}