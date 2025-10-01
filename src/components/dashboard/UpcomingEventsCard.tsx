import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { format, isPast, isFuture, isToday } from "date-fns";

interface Event {
  id: string;
  title: string;
  date: Date;
  time: string;
  type: "exam" | "meeting" | "event" | "holiday";
  location?: string;
}

export function UpcomingEventsCard() {
  // Mock data - replace with actual query
  const events: Event[] = [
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

  return (
    <Card>
      <CardHeader>
        <CardTitle>Upcoming Events</CardTitle>
        <CardDescription>Important dates and schedules</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {events.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No upcoming events
            </p>
          ) : (
            events.map((event) => (
              <div
                key={event.id}
                className="flex items-start gap-3 p-3 border rounded-lg hover:bg-muted/50 transition-colors"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                  <Calendar className="h-6 w-6 text-primary" />
                </div>
                <div className="flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <h4 className="font-semibold">{event.title}</h4>
                    {getEventBadge(event.type)}
                  </div>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {format(event.date, "MMM dd, yyyy")}
                    </div>
                    <div className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {event.time}
                    </div>
                  </div>
                  {event.location && (
                    <p className="text-xs text-muted-foreground">
                      📍 {event.location}
                    </p>
                  )}
                </div>
                {isToday(event.date) && (
                  <Badge variant="outline" className="text-xs">
                    Today
                  </Badge>
                )}
              </div>
            ))
          )}
          
          <Button variant="outline" className="w-full">
            View All Events
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
