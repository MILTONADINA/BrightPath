import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, MapPin, Loader2, AlertCircle } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { format, isWithinInterval, parse } from "date-fns";

const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

export function UpcomingClassesWidget() {
  const { user } = useAuth();
  // Staff ID may be on user or in user_app_metadata
  const staffId = user?.user_metadata?.staff_id;

  // Fetch today's timetable entries for this teacher
  const { data: upcomingClasses = [], isLoading, error } = useQuery({
    queryKey: ["teacher-upcoming-classes", staffId],
    queryFn: async () => {
      if (!staffId) return [];

      const today = new Date();
      const todayDayName = DAY_NAMES[today.getDay()];

      const { data, error: fetchError } = await supabase
        .from("timetable_entries")
        .select(`
          id,
          day_of_week,
          start_time,
          end_time,
          room,
          subjects (
            name
          ),
          classes (
            name
          )
        `)
        .eq("teacher_id", staffId)
        .eq("day_of_week", todayDayName)
        .order("start_time", { ascending: true });

      if (fetchError) {
        console.error("Error fetching timetable:", fetchError);
        throw fetchError;
      }

      // Process entries to determine which is "now"
      const now = new Date();
      const processedEntries = (data || []).map((entry) => {
        let startTime: Date;
        let endTime: Date;
        
        try {
          startTime = parse(entry.start_time, "HH:mm:ss", today);
          endTime = parse(entry.end_time, "HH:mm:ss", today);
        } catch {
          return null;
        }
        
        const isNow = isWithinInterval(now, { 
          start: startTime, 
          end: endTime 
        });

        return {
          id: entry.id,
          subject: (entry.subjects as { name: string } | null)?.name || "Unknown Subject",
          class: (entry.classes as { name: string } | null)?.name || "Unknown Class",
          time: `${format(startTime, "HH:mm")} - ${format(endTime, "HH:mm")}`,
          room: entry.room || "TBD",
          isNow,
        };
      }).filter((entry): entry is NonNullable<typeof entry> => entry !== null);

      // Filter to show only upcoming (not past) classes
      const currentMins = now.getHours() * 60 + now.getMinutes();
      return processedEntries.filter((entry) => {
        const [startHour, startMin] = entry.time.split(" - ")[0].split(":").map(Number);
        const entryStartMins = startHour * 60 + startMin;
        return entryStartMins >= currentMins - 60; // Show classes from 1 hour ago onwards
      }).slice(0, 5);
    },
    enabled: !!staffId,
    refetchInterval: 60000,
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-muted-foreground">
          <AlertCircle className="mx-auto h-6 w-6 mb-2" />
          <p>Unable to load schedule</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="h-5 w-5" />
          Today's Classes
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {upcomingClasses.length === 0 ? (
          <p className="text-center text-muted-foreground py-4">
            No classes scheduled for today
          </p>
        ) : (
          upcomingClasses.map((cls) => (
            <div
              key={cls.id}
              className={`p-3 border rounded-lg ${
                cls.isNow ? "bg-primary/5 border-primary" : ""
              }`}
            >
              <div className="flex items-start justify-between mb-2">
                <div>
                  <p className="font-semibold">{cls.subject}</p>
                  <p className="text-sm text-muted-foreground">{cls.class}</p>
                </div>
                {cls.isNow && (
                  <Badge variant="default" className="animate-pulse">
                    Now
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <div className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {cls.time}
                </div>
                <div className="flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  {cls.room}
                </div>
              </div>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

