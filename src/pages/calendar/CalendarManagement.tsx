import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import EventCalendar from "@/components/calendar/EventCalendar";
import EventsList from "@/components/calendar/EventsList";
import CreateEventDialog from "@/components/calendar/CreateEventDialog";
import Box from "@mui/material/Box";

export default function CalendarManagement() {
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
  const [view, setView] = useState<"calendar" | "list">("calendar");

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Calendar & Events</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Manage school events, holidays, and important dates
          </Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            variant={view === "calendar" ? "default" : "outline"}
            onClick={() => setView("calendar")}
          >
            <CalendarTodayIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Calendar
          </Button>
          <Button
            variant={view === "list" ? "default" : "outline"}
            onClick={() => setView("list")}
          >
            List View
          </Button>
          <CreateEventDialog />
        </Box>
      </Box>

      <Card>
        <CardContent sx={{ p: 3 }}>
          {view === "calendar" ? (
            <EventCalendar 
              selectedDate={selectedDate} 
              onSelectDate={setSelectedDate} 
            />
          ) : (
            <EventsList selectedDate={selectedDate} />
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
