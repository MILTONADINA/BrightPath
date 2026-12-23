import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { onActivate } from "@/lib/a11y/activate";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import PlaceIcon from "@mui/icons-material/Place";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { format, isToday, differenceInCalendarDays, parseISO } from "date-fns";
import { useNavigate } from "react-router-dom";
import { Box } from "@mui/material";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/shared/ErrorState";
import { useUpcomingEvents } from "@/hooks/queries/useEvents";
import type { Event as CalendarEvent } from "@/lib/api/events";

interface Event {
  id: string;
  title: string;
  date: Date;
  time: string;
  type: "exam" | "meeting" | "event" | "holiday";
  location?: string;
}

function toCardEvent(event: CalendarEvent): Event {
  const type: Event["type"] =
    event.event_type === "exam"
      ? "exam"
      : event.event_type === "meeting" || event.event_type === "parent_teacher"
        ? "meeting"
        : event.event_type === "holiday"
          ? "holiday"
          : "event";
  return {
    id: event.id,
    title: event.title,
    date: parseISO(event.start_date),
    time: event.start_time || (event.start_time === null ? "All day" : "All day"),
    type,
    location: event.location || undefined,
  };
}

export function UpcomingEventsCard() {
  const navigate = useNavigate();
  const { data, isLoading, error, refetch } = useUpcomingEvents(3);
  const events = (data ?? []).map(toCardEvent);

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
    const days = differenceInCalendarDays(date, new Date());
    if (days === 0) return "Today";
    if (days === 1) return "Tomorrow";
    return `in ${days} days`;
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader sx={{ pb: { sm: 2 } }}>
          <CardTitle sx={{ fontSize: { md: '1.125rem' }, fontWeight: 700 }}>Upcoming Events</CardTitle>
          <CardDescription sx={{ fontSize: { md: '0.875rem' } }}>Important dates and schedules</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {[1, 2, 3].map((item) => <Skeleton key={item} sx={{ height: 72, width: '100%' }} />)}
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardHeader sx={{ pb: { sm: 2 } }}>
          <CardTitle sx={{ fontSize: { md: '1.125rem' }, fontWeight: 700 }}>Upcoming Events</CardTitle>
          <CardDescription sx={{ fontSize: { md: '0.875rem' } }}>Important dates and schedules</CardDescription>
        </CardHeader>
        <CardContent>
          <ErrorState
            error={error}
            title="Events unavailable"
            message="We couldn't verify the upcoming calendar events."
            retry={() => void refetch()}
          />
        </CardContent>
      </Card>
    );
  }

  const handleEventClick = (eventId: string) => {
    // Navigate to calendar with event highlighted
    void navigate(`/calendar?event=${eventId}`); // void: router navigation does not reject unhandled
  };

  return (
    <Card>
      <CardHeader sx={{ pb: { sm: 2 } }}>
        <CardTitle sx={{ fontSize: { md: '1.125rem' }, fontWeight: 700 }}>Upcoming Events</CardTitle>
        <CardDescription sx={{ fontSize: { md: '0.875rem' } }}>Important dates and schedules</CardDescription>
      </CardHeader>
      <CardContent>
        <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 1.5 } }}>
          {events.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: { lg: 4 }, display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 1 } }}>
              <CalendarTodayIcon sx={{ height: { md: 48 }, width: { md: 48 }, mx: 'auto', color: 'text.disabled' }} />
              <Box component="p" sx={{ fontSize: { lg: '0.875rem' }, color: 'text.secondary' }}>
                No upcoming events
              </Box>
              <Button
                variant="outline"
                size="sm"
                sx={{ minHeight: { lg: '36px' }, fontSize: { lg: '0.875rem' }, px: { md: 2 } }}
                onClick={() => { void navigate("/calendar"); /* void: router navigation does not reject unhandled */ }}
              >
                View Calendar
              </Button>
            </Box>
          ) : (
            <>
              {events.map((event) => (
              <Box
                key={event.id}
                onClick={() => handleEventClick(event.id)}
                sx={{ display: 'flex', alignItems: 'flex-start', gap: { md: 2 }, p: { md: 2 }, border: 1, borderColor: 'divider', borderRadius: 2, transition: 'all 150ms', cursor: 'pointer', minHeight: { lg: 'auto' }, '&:hover': { bgcolor: 'action.selected', borderColor: 'primary.light', boxShadow: 1 } }} role="button" tabIndex={0} onKeyDown={onActivate(() => { handleEventClick(event.id) })}>
                  <Box sx={{ display: 'flex', height: { md: 56 }, width: { md: 56 }, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: 2, transition: 'all 150ms', bgcolor: 'action.selected' }}>
                    <CalendarTodayIcon sx={{ height: { md: 28 }, width: { md: 28 }, color: 'primary.main' }} />
                  </Box>
                  <Box sx={{ flex: 1, display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 1 }, minWidth: 0 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: { md: 1 }, flexWrap: 'wrap' }}>
                      <Box component="h4" sx={{ fontWeight: 600, fontSize: { md: '0.875rem' }, transition: 'color 150ms' }}>
                        {event.title}
                      </Box>
                      {getEventBadge(event.type)}
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: { md: 1.5 }, fontSize: { md: '0.75rem' }, color: 'text.secondary', flexWrap: 'wrap' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: { md: 0.5 } }}>
                        <CalendarTodayIcon sx={{ height: { md: 12 }, width: { md: 12 } }} />
                        <span>{format(event.date, "MMM dd, yyyy")}</span>
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: { md: 0.5 } }}>
                        <AccessTimeIcon sx={{ height: { md: 12 }, width: { md: 12 } }} />
                        <span>{event.time}</span>
                      </Box>
                    </Box>
                    {event.location && (
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: { md: 0.5 }, fontSize: { md: '0.75rem' }, color: 'text.secondary' }}>
                        <PlaceIcon sx={{ height: { md: 12 }, width: { md: 12 } }} />
                        <span>{event.location}</span>
                      </Box>
                    )}
                  </Box>
                  <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: { md: 1 }, flexShrink: 0 }}>
                    <Badge
                      variant="outline"
                      sx={{ fontSize: { xs: '1rem', sm: '0.875rem', md: '0.75rem' }, px: { xs: 2, sm: 1.5, md: 1 }, py: { xs: 1, sm: 0.75, md: 0.25 }, ...(isToday(event.date) && { borderColor: 'primary.main', color: 'primary.main' }) }}
                    >
                      {getDaysUntil(event.date)}
                    </Badge>
                    <ArrowForwardIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'text.secondary', transition: 'all 150ms' }} />
                  </Box>
                </Box>
              ))}

              <Button
                variant="outline"
                sx={{ width: '100%', minHeight: { md: '40px' }, fontSize: { md: '0.875rem' } }}
                onClick={() => { void navigate("/calendar"); /* void: router navigation does not reject unhandled */ }}
              >
                View All Events
                <ArrowForwardIcon sx={{ ml: { sm: 1 }, height: { md: 16 }, width: { md: 16 } }} />
              </Button>
            </>
          )}
        </Box>
      </CardContent>
    </Card>
  );
}
