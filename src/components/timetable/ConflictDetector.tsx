import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import PersonIcon from "@mui/icons-material/Person";
import WarningIcon from "@mui/icons-material/Warning";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { TimetableConflict } from "@/types/timetable";

export function ConflictDetector() {
  // Mock conflict data
  const conflicts: (TimetableConflict & { id: string })[] = [
    {
      id: "1",
      type: "teacher_overlap",
      severity: "high",
      teacher: "Mr. Ochieng",
      slots: [
        { day: "Monday", time: "09:00-10:00", class: "Form 1 East", subject: "Mathematics" },
        { day: "Monday", time: "09:00-10:00", class: "Form 2 West", subject: "Physics" },
      ],
    },
    {
      id: "2",
      type: "room_overlap",
      severity: "medium",
      room: "Lab 1",
      slots: [
        { day: "Tuesday", time: "14:00-15:00", class: "Form 3 East", subject: "Chemistry" },
        { day: "Tuesday", time: "14:00-15:00", class: "Form 4 West", subject: "Biology" },
      ],
    },
    {
      id: "3",
      type: "class_no_break",
      severity: "low",
      class: "Form 1 East",
      slots: [
        { day: "Wednesday", time: "08:00-09:00", subject: "English" },
        { day: "Wednesday", time: "09:00-10:00", subject: "Mathematics" },
        { day: "Wednesday", time: "10:00-11:00", subject: "Science" },
        { day: "Wednesday", time: "11:00-12:00", subject: "Kiswahili" },
      ],
    },
  ];

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "high":
        return "destructive";
      case "medium":
        return "secondary";
      case "low":
        return "outline";
      default:
        return "default";
    }
  };

  const getConflictIcon = (type: string) => {
    switch (type) {
      case "teacher_overlap":
        return <PersonIcon className="h-4 w-4" />;
      case "room_overlap":
        return <CalendarTodayIcon className="h-4 w-4" />;
      case "class_no_break":
        return <AccessTimeIcon className="h-4 w-4" />;
      default:
        return <WarningIcon className="h-4 w-4" />;
    }
  };

  const getConflictTitle = (type: string) => {
    switch (type) {
      case "teacher_overlap":
        return "Teacher Double Booking";
      case "room_overlap":
        return "Room Conflict";
      case "class_no_break":
        return "No Break Period";
      default:
        return "Scheduling Conflict";
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Timetable Conflicts</CardTitle>
            <CardDescription>
              Detected scheduling issues that need resolution
            </CardDescription>
          </div>
          <Badge variant="destructive" className="text-lg">
            {conflicts.length}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {conflicts.length === 0 ? (
          <Alert>
            <AlertDescription>
              No conflicts detected. Your timetable is optimally scheduled!
            </AlertDescription>
          </Alert>
        ) : (
          conflicts.map((conflict) => (
            <Alert key={conflict.id} variant={conflict.severity === "high" ? "destructive" : "default"}>
              <div className="flex items-start gap-3">
                <div className="mt-0.5">
                  {getConflictIcon(conflict.type)}
                </div>
                <div className="flex-1 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold">{getConflictTitle(conflict.type)}</p>
                    <Badge variant={getSeverityColor(conflict.severity)}>
                      {conflict.severity}
                    </Badge>
                  </div>

                  {conflict.type === "teacher_overlap" && (
                    <>
                      <p className="text-sm">
                        <strong>{conflict.teacher}</strong> is scheduled for multiple classes at the
                        same time:
                      </p>
                      <div className="space-y-2 pl-4 border-l-2 border-muted">
                        {conflict.slots.map((slot) => (
                          <div key={`${slot.day}-${slot.time}`} className="text-sm">
                            <p className="font-medium">
                              {slot.day} {slot.time}
                            </p>
                            <p className="text-muted-foreground">
                              {'class' in slot && slot.class} - {slot.subject}
                            </p>
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {conflict.type === "room_overlap" && (
                    <>
                      <p className="text-sm">
                        <strong>{conflict.room}</strong> is double-booked:
                      </p>
                      <div className="space-y-2 pl-4 border-l-2 border-muted">
                        {conflict.slots.map((slot) => (
                          <div key={`${slot.day}-${slot.time}`} className="text-sm">
                            <p className="font-medium">
                              {slot.day} {slot.time}
                            </p>
                            <p className="text-muted-foreground">
                              {'class' in slot && slot.class} - {slot.subject}
                            </p>
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  {conflict.type === "class_no_break" && (
                    <>
                      <p className="text-sm">
                        <strong>{conflict.class}</strong> has {conflict.slots.length} consecutive
                        periods without a break:
                      </p>
                      <div className="space-y-1 pl-4 border-l-2 border-muted">
                        {conflict.slots.map((slot) => (
                          <div key={`${slot.day}-${slot.time}`} className="text-sm">
                            <span className="font-medium">{slot.time}</span> - {slot.subject}
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  <Button variant="outline" size="sm">
                    Resolve Conflict
                  </Button>
                </div>
              </div>
            </Alert>
          ))
        )}
      </CardContent>
    </Card>
  );
}
