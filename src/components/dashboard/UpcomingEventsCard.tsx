import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar, Clock, MapPin, ArrowRight, Loader2, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { format, isFuture, isToday, differenceInDays, parseISO } from "date-fns";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface Event {
  id: string;
  title: string;
  date: Date;
  time: string;
  type: "exam" | "meeting" | "event" | "holiday";
  location?: string;
}

export function UpcomingEventsCard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const tenantId = user?.user_metadata?.tenant_id;
  
  // Fetch real calendar events from Supabase
  const { data: events = [], isLoading, error } = useQuery({
    queryKey: ["upcoming-events", tenantId],
    queryFn: async () => {
      const today = new Date();
      const todayStr = format(today, "yyyy-MM-dd");
      
      const { data, error: fetchError } = await supabase
        .from("calendar_events")
        .select(`
          id,
          title,
          start_date,
          start_time,
          event_type,
          location
        `)
        .gte("start_date", todayStr)
        .order("start_date", { ascending: true })
        .limit(5);

      if (fetchError) {
        console.error("Error fetching events:", fetchError);
        throw fetchError;
      }

      // Map to Event interface
      const typeMapping: Record<string, Event["type"]> = {
        exam: "exam",
        meeting: "meeting",
        holiday: "holiday",
        sports: "event",
        academic: "event",
        trip: "event",
        ceremony: "event",
        other: "event",
      };

      return (data || []).map((event): Event => ({
        id: event.id,
        title: event.title,
        date: parseISO(event.start_date),
        time: event.start_time ? format(parseISO(`2000-01-01T${event.start_time}`), "HH:mm") : "All day",
        type: typeMapping[event.event_type] || "event",
        location: event.location || undefined,
      })).filter(event => isFuture(event.date) || isToday(event.date)).slice(0, 3);
    },
    enabled: true,
  });

  const getEventBadge = (type: Event["type"]) => {
    const variants: Record<Event["type"], { variant: "default" | "secondary" | "destructive" | "outline"; label: string }> = {
      exam: { variant: "destructive", label: "Exam" },
      meeting: { variant: "default", label: "Meeting" },
      event: { variant: "secondary", label: "Event" },
      holiday: { variant: "outline", label: "Holiday" },
    };

    const config = variants[type];
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  const getDaysUntil = (date: Date) => {
    const days = differenceInDays(date, new Date());
    if (days === 0) return "Today";
    if (days === 1) return "Tomorrow";
    return `in ${days} days`;
  };

  const handleEventClick = (eventId: string) => {
    // Navigate to calendar with event highlighted
    navigate(`/calendar?event=${eventId}`);
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-12 flex justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          <AlertCircle className="mx-auto h-8 w-8 mb-2" />
          <p>Unable to load events</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-5 sm:pb-4">
        <CardTitle className="text-3xl sm:text-2xl md:text-lg font-bold">Upcoming Events</CardTitle>
        <CardDescription className="text-xl sm:text-lg md:text-sm">Important dates and schedules</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-5 sm:space-y-4 md:space-y-3">
          {events.length === 0 ? (
            <div className="text-center py-14 sm:py-12 md:py-10 lg:py-8 space-y-5 sm:space-y-4 md:space-y-2">
              <Calendar className="h-20 w-20 sm:h-16 sm:w-16 md:h-12 md:w-12 mx-auto text-muted-foreground/50" />
              <p className="text-2xl sm:text-xl md:text-lg lg:text-sm text-muted-foreground">
                No upcoming events
              </p>
              <Button 
                variant="outline" 
                size="sm"
                className="min-h-[56px] sm:min-h-[52px] md:min-h-[48px] lg:min-h-[36px] text-xl sm:text-lg md:text-base lg:text-sm px-6 sm:px-5 md:px-4 touch-manipulation"
                onClick={() => navigate("/calendar")}
              >
                View Calendar
              </Button>
            </div>
          ) : (
            <>
              {events.map((event) => (
              <div
                key={event.id}
                onClick={() => handleEventClick(event.id)}
                className="group flex items-start gap-6 sm:gap-5 md:gap-4 p-6 sm:p-5 md:p-4 border rounded-lg hover:bg-muted/50 hover:border-primary/30 hover:shadow-sm transition-all duration-200 cursor-pointer touch-manipulation min-h-[112px] sm:min-h-[104px] md:min-h-[96px] lg:min-h-auto"
              >
                  <div className="flex h-20 w-20 sm:h-16 sm:w-16 md:h-14 md:w-14 shrink-0 items-center justify-center rounded-lg bg-primary/10 group-hover:bg-primary/20 transition-all duration-200">
                    <Calendar className="h-10 w-10 sm:h-8 sm:w-8 md:h-7 md:w-7 text-primary" />
                  </div>
                  <div className="flex-1 space-y-3 sm:space-y-2.5 md:space-y-2 min-w-0">
                    <div className="flex items-center gap-4 sm:gap-3 md:gap-2 flex-wrap">
                      <h4 className="font-semibold text-xl sm:text-lg md:text-sm group-hover:text-primary transition-colors">
                        {event.title}
                      </h4>
                      {getEventBadge(event.type)}
                    </div>
                    <div className="flex items-center gap-5 sm:gap-4 md:gap-3 text-lg sm:text-base md:text-xs text-muted-foreground flex-wrap">
                      <div className="flex items-center gap-2.5 sm:gap-2 md:gap-1">
                        <Calendar className="h-6 w-6 sm:h-5 sm:w-5 md:h-3 md:w-3" />
                        <span>{format(event.date, "MMM dd, yyyy")}</span>
                      </div>
                      <div className="flex items-center gap-2.5 sm:gap-2 md:gap-1">
                        <Clock className="h-6 w-6 sm:h-5 sm:w-5 md:h-3 md:w-3" />
                        <span>{event.time}</span>
                      </div>
                    </div>
                    {event.location && (
                      <div className="flex items-center gap-2.5 sm:gap-2 md:gap-1 text-lg sm:text-base md:text-xs text-muted-foreground">
                        <MapPin className="h-6 w-6 sm:h-5 sm:w-5 md:h-3 md:w-3" />
                        <span>{event.location}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-3 sm:gap-2.5 md:gap-2 shrink-0">
                    <Badge 
                      variant="outline" 
                      className={cn(
                        "text-base sm:text-sm md:text-xs px-4 sm:px-3 md:px-2 py-2 sm:py-1.5 md:py-0.5",
                        isToday(event.date) && "border-primary text-primary"
                      )}
                    >
                      {getDaysUntil(event.date)}
                    </Badge>
                    <ArrowRight className="h-8 w-8 sm:h-6 sm:w-6 md:h-4 md:w-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
                  </div>
                </div>
              ))}
              
              <Button 
                variant="outline" 
                className="w-full group min-h-[56px] sm:min-h-[52px] md:min-h-[40px] text-xl sm:text-lg md:text-sm touch-manipulation"
                onClick={() => navigate("/calendar")}
              >
                View All Events
                <ArrowRight className="ml-3 sm:ml-2 h-8 w-8 sm:h-6 sm:w-6 md:h-4 md:w-4 group-hover:translate-x-1 transition-transform" />
              </Button>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
