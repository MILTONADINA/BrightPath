import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar, Clock, MapPin, ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { format, isPast, isFuture, isToday, differenceInDays } from "date-fns";
import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";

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
  
  // Mock data - replace with actual query
  const allEvents: Event[] = [
    {
      id: "1",
      title: "Parent-Teacher Meeting",
      date: new Date(2025, 9, 10),
      time: "14:00",
      type: "meeting",
      location: "Main Hall",
    },
    {
      id: "2",
      title: "Mid-Term Exams Begin",
      date: new Date(2025, 9, 15),
      time: "08:00",
      type: "exam",
    },
    {
      id: "3",
      title: "Sports Day",
      date: new Date(2025, 9, 20),
      time: "09:00",
      type: "event",
      location: "Sports Field",
    },
  ];

  // Sort events by date and filter to show only upcoming events
  const events = allEvents
    .filter(event => isFuture(event.date) || isToday(event.date))
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .slice(0, 3); // Show only 3 upcoming events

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

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base sm:text-lg">Upcoming Events</CardTitle>
        <CardDescription className="text-xs sm:text-sm">Important dates and schedules</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-2 sm:space-y-3">
          {events.length === 0 ? (
            <div className="text-center py-6 sm:py-8 space-y-2">
              <Calendar className="h-10 w-10 sm:h-12 sm:w-12 mx-auto text-muted-foreground/50" />
              <p className="text-sm sm:text-sm text-muted-foreground">
                No upcoming events
              </p>
              <Button 
                variant="outline" 
                size="sm"
                className="min-h-[36px] sm:min-h-[32px]"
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
                  className="group flex items-start gap-3 sm:gap-4 p-3 sm:p-4 border rounded-lg hover:bg-muted/50 hover:border-primary/50 hover:shadow-md transition-all duration-300 cursor-pointer hover:-translate-y-0.5 touch-manipulation"
                >
                  <div className="flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-lg bg-primary/10 group-hover:bg-primary/20 transition-all duration-300 group-hover:scale-105">
                    <Calendar className="h-6 w-6 sm:h-7 sm:w-7 text-primary transition-transform duration-300 group-hover:scale-110" />
                  </div>
                  <div className="flex-1 space-y-1 sm:space-y-2 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-semibold text-base sm:text-sm group-hover:text-primary transition-colors">
                        {event.title}
                      </h4>
                      {getEventBadge(event.type)}
                    </div>
                    <div className="flex items-center gap-2 sm:gap-3 text-sm sm:text-xs text-muted-foreground flex-wrap">
                      <div className="flex items-center gap-1">
                        <Calendar className="h-4 w-4 sm:h-3 sm:w-3" />
                        <span>{format(event.date, "MMM dd, yyyy")}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Clock className="h-4 w-4 sm:h-3 sm:w-3" />
                        <span>{event.time}</span>
                      </div>
                    </div>
                    {event.location && (
                      <div className="flex items-center gap-1 text-sm sm:text-xs text-muted-foreground">
                        <MapPin className="h-4 w-4 sm:h-3 sm:w-3" />
                        <span>{event.location}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1 sm:gap-2 shrink-0">
                    <Badge 
                      variant="outline" 
                      className={cn(
                        "text-xs sm:text-xs",
                        isToday(event.date) && "border-primary text-primary"
                      )}
                    >
                      {getDaysUntil(event.date)}
                    </Badge>
                    <ArrowRight className="h-5 w-5 sm:h-4 sm:w-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
                  </div>
                </div>
              ))}
              
              <Button 
                variant="outline" 
                className="w-full group min-h-[44px] sm:min-h-[40px]"
                onClick={() => navigate("/calendar")}
              >
                View All Events
                <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
              </Button>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
