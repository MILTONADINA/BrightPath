import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import PersonIcon from "@mui/icons-material/Person";
import WarningIcon from "@mui/icons-material/Warning";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { TimetableConflict } from "@/types/timetable";
import { Box } from "@mui/material";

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
        return <PersonIcon sx={{ height: 16, width: 16 }} />;
      case "room_overlap":
        return <CalendarTodayIcon sx={{ height: 16, width: 16 }} />;
      case "class_no_break":
        return <AccessTimeIcon sx={{ height: 16, width: 16 }} />;
      default:
        return <WarningIcon sx={{ height: 16, width: 16 }} />;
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
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <CardTitle>Timetable Conflicts</CardTitle>
            <CardDescription>
              Detected scheduling issues that need resolution
            </CardDescription>
          </div>
          <Badge variant="destructive" sx={{ fontSize: '1.125rem' }}>
            {conflicts.length}
          </Badge>
        </Box>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {conflicts.length === 0 ? (
          <Alert>
            <AlertDescription>
              No conflicts detected. Your timetable is optimally scheduled!
            </AlertDescription>
          </Alert>
        ) : (
          conflicts.map((conflict) => (
            <Alert key={conflict.id} variant={conflict.severity === "high" ? "destructive" : "default"}>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                <Box sx={{ mt: 0.25 }}>
                  {getConflictIcon(conflict.type)}
                </Box>
                <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Box component="p" sx={{ fontWeight: 600 }}>{getConflictTitle(conflict.type)}</Box>
                    <Badge variant={getSeverityColor(conflict.severity)}>
                      {conflict.severity}
                    </Badge>
                  </Box>

                  {conflict.type === "teacher_overlap" && (
                    <>
                      <Box component="p" sx={{ fontSize: '0.875rem' }}>
                        <strong>{conflict.teacher}</strong> is scheduled for multiple classes at the
                        same time:
                      </Box>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, pl: 2, borderLeft: 2, borderColor: 'divider' }}>
                        {conflict.slots.map((slot) => (
                          <Box key={`${slot.day}-${slot.time}`} sx={{ fontSize: '0.875rem' }}>
                            <Box component="p" sx={{ fontWeight: 500 }}>
                              {slot.day} {slot.time}
                            </Box>
                            <Box component="p" sx={{ color: 'text.secondary' }}>
                              {'class' in slot && slot.class} - {slot.subject}
                            </Box>
                          </Box>
                        ))}
                      </Box>
                    </>
                  )}

                  {conflict.type === "room_overlap" && (
                    <>
                      <Box component="p" sx={{ fontSize: '0.875rem' }}>
                        <strong>{conflict.room}</strong> is double-booked:
                      </Box>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, pl: 2, borderLeft: 2, borderColor: 'divider' }}>
                        {conflict.slots.map((slot) => (
                          <Box key={`${slot.day}-${slot.time}`} sx={{ fontSize: '0.875rem' }}>
                            <Box component="p" sx={{ fontWeight: 500 }}>
                              {slot.day} {slot.time}
                            </Box>
                            <Box component="p" sx={{ color: 'text.secondary' }}>
                              {'class' in slot && slot.class} - {slot.subject}
                            </Box>
                          </Box>
                        ))}
                      </Box>
                    </>
                  )}

                  {conflict.type === "class_no_break" && (
                    <>
                      <Box component="p" sx={{ fontSize: '0.875rem' }}>
                        <strong>{conflict.class}</strong> has {conflict.slots.length} consecutive
                        periods without a break:
                      </Box>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, pl: 2, borderLeft: 2, borderColor: 'divider' }}>
                        {conflict.slots.map((slot) => (
                          <Box key={`${slot.day}-${slot.time}`} sx={{ fontSize: '0.875rem' }}>
                            <Box component="span" sx={{ fontWeight: 500 }}>{slot.time}</Box> - {slot.subject}
                          </Box>
                        ))}
                      </Box>
                    </>
                  )}

                  <Button variant="outline" size="sm">
                    Resolve Conflict
                  </Button>
                </Box>
              </Box>
            </Alert>
          ))
        )}
      </CardContent>
    </Card>
  );
}
