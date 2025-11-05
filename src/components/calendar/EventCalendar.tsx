import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";

interface EventCalendarProps {
  selectedDate: Date | undefined;
  onSelectDate: (date: Date | undefined) => void;
}

export default function EventCalendar({ selectedDate, onSelectDate }: EventCalendarProps) {
  const { data: events } = useQuery({
    queryKey: ["calendar-events"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("calendar_events")
        .select("id, tenant_id, title, description, event_type, start_date, end_date, is_recurring, recurrence_rule, color, is_public_holiday, country_code, class_section_id, created_by, created_at, updated_at, meeting_url, meeting_platform, sync_to_calendar, reminder_enabled, reminder_hours_before")
        .order("start_date");
      if (error) throw error;
      return data;
    },
  });

  const { data: dayEvents } = useQuery({
    queryKey: ["day-events", selectedDate],
    queryFn: async () => {
      if (!selectedDate) return [];
      
      const dateStr = format(selectedDate, "yyyy-MM-dd");
      const { data, error } = await supabase
        .from("calendar_events")
        .select("id, tenant_id, title, description, event_type, start_date, end_date, is_recurring, recurrence_rule, color, is_public_holiday, country_code, class_section_id, created_by, created_at, updated_at, meeting_url, meeting_platform, sync_to_calendar, reminder_enabled, reminder_hours_before")
        .lte("start_date", dateStr)
        .gte("end_date", dateStr)
        .order("start_date");
      
      if (error) throw error;
      return data;
    },
    enabled: !!selectedDate,
  });

  const eventDates = events?.map(e => new Date(e.start_date)) || [];

  return (
    <div className="grid md:grid-cols-2 gap-6 sm:gap-5 md:gap-4">
      <div>
        <Calendar
          mode="single"
          selected={selectedDate}
          onSelect={onSelectDate}
          className={cn("rounded-md border pointer-events-auto text-base sm:text-sm")}
          modifiers={{
            event: eventDates,
          }}
          modifiersStyles={{
            event: {
              fontWeight: "bold",
              textDecoration: "underline",
            },
          }}
        />
      </div>
      
      <div className="space-y-4 sm:space-y-3">
        <h3 className="font-semibold text-lg sm:text-base">
          {selectedDate ? format(selectedDate, "MMMM d, yyyy") : "Select a date"}
        </h3>
        
        {dayEvents && dayEvents.length > 0 ? (
          <div className="space-y-3 sm:space-y-2">
            {dayEvents.map((event) => (
              <div
                key={event.id}
                className="p-4 sm:p-3 rounded-lg border space-y-2 sm:space-y-1.5"
                style={{ borderLeftWidth: "4px", borderLeftColor: event.color || "hsl(var(--primary))" }}
              >
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-medium text-base sm:text-sm">{event.title}</h4>
                  <Badge variant="outline" className="text-xs">{event.event_type}</Badge>
                </div>
                {event.description && (
                  <p className="text-sm sm:text-xs text-muted-foreground">{event.description}</p>
                )}
                <div className="text-xs sm:text-[10px] text-muted-foreground">
                  {format(new Date(event.start_date), "MMM d")} - {format(new Date(event.end_date), "MMM d")}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground text-sm sm:text-xs">No events for this date</p>
        )}
      </div>
    </div>
  );
}
