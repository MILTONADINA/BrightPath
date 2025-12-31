import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import PlaceIcon from "@mui/icons-material/Place";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { format, isFuture, isToday, differenceInDays } from "date-fns";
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
      <CardHeader className="pb-5 sm:pb-4">
        <CardTitle className="text-3xl sm:text-2xl md:text-lg font-bold">Upcoming Events</CardTitle>
        <CardDescription className="text-xl sm:text-lg md:text-sm">Important dates and schedules</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-5 sm:space-y-4 md:space-y-3">
          {events.length === 0 ? (
            <div className="text-center py-14 sm:py-12 md:py-10 lg:py-8 space-y-5 sm:space-y-4 md:space-y-2">
              <CalendarTodayIcon className="h-20 w-20 sm:h-16 sm:w-16 md:h-12 md:w-12 mx-auto text-muted-foreground/50" />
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
                className="group flex items-start gap-6 sm:gap-5 md:gap-4 p-6 sm:p-5 md:p-4 border rounded-lg hover:bg-muted/50 hover:border-primary/30 hover:shadow-sm transition-all duration-200 cursor-pointer touch-manipulation min-h-[112px] sm:min-h-[104px] md:min-h-[96px] lg:min-h-[auto]"
              >
                  <div className="flex h-20 w-20 sm:h-16 sm:w-16 md:h-14 md:w-14 shrink-0 items-center justify-center rounded-lg bg-primary/10 group-hover:bg-primary/20 transition-all duration-200">
                    <CalendarTodayIcon className="h-10 w-10 sm:h-8 sm:w-8 md:h-7 md:w-7 text-primary" />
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
                        <CalendarTodayIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-3 md:w-3" />
                        <span>{format(event.date, "MMM dd, yyyy")}</span>
                      </div>
                      <div className="flex items-center gap-2.5 sm:gap-2 md:gap-1">
                        <AccessTimeIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-3 md:w-3" />
                        <span>{event.time}</span>
                      </div>
                    </div>
                    {event.location && (
                      <div className="flex items-center gap-2.5 sm:gap-2 md:gap-1 text-lg sm:text-base md:text-xs text-muted-foreground">
                        <PlaceIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-3 md:w-3" />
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
                    <ArrowForwardIcon className="h-8 w-8 sm:h-6 sm:w-6 md:h-4 md:w-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
                  </div>
                </div>
              ))}
              
              <Button 
                variant="outline" 
                className="w-full group min-h-[56px] sm:min-h-[52px] md:min-h-[40px] text-xl sm:text-lg md:text-sm touch-manipulation"
                onClick={() => navigate("/calendar")}
              >
                View All Events
                <ArrowForwardIcon className="ml-3 sm:ml-2 h-8 w-8 sm:h-6 sm:w-6 md:h-4 md:w-4 group-hover:translate-x-1 transition-transform" />
              </Button>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
