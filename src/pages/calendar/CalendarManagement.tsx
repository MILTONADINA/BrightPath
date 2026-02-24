import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import { Calendar as CalendarIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import EventCalendar from "@/components/calendar/EventCalendar";
import EventsList from "@/components/calendar/EventsList";
import CreateEventDialog from "@/components/calendar/CreateEventDialog";

export default function CalendarManagement() {
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
  const [view, setView] = useState<"calendar" | "list">("calendar");

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Calendar & Events</h1>
          <p className="text-muted-foreground">
            Manage school events, holidays, and important dates
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant={view === "calendar" ? "default" : "outline"}
            onClick={() => setView("calendar")}
          >
            <CalendarIcon className="mr-2 h-4 w-4" />
            Calendar
          </Button>
          <Button
            variant={view === "list" ? "default" : "outline"}
            onClick={() => setView("list")}
          >
            List View
          </Button>
          <CreateEventDialog />
        </div>
      </div>

      <Card>
        <CardContent className="p-6">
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
    </div>
  );
}
