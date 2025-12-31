import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import PlaceIcon from "@mui/icons-material/Place";
import { Badge } from "@/components/ui/badge";

export function UpcomingClassesWidget() {
  // Mock data - in real app, fetch from timetable
  const upcomingClasses = [
    {
      id: "1",
      subject: "Mathematics",
      class: "Form 3 East",
      time: "09:00 - 10:00",
      room: "Room 201",
      isNow: true,
    },
    {
      id: "2",
      subject: "Physics",
      class: "Form 4 West",
      time: "10:00 - 11:00",
      room: "Lab 1",
      isNow: false,
    },
    {
      id: "3",
      subject: "Chemistry",
      class: "Form 3 North",
      time: "11:00 - 12:00",
      room: "Lab 2",
      isNow: false,
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <AccessTimeIcon className="h-5 w-5" />
          Upcoming Classes
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {upcomingClasses.map((cls) => (
          <div
            key={cls.id}
            className={`p-3 border rounded-lg ${
              cls.isNow ? "bg-primary/5 border-primary" : ""
            }`}
          >
            <div className="flex items-start justify-between mb-2">
              <div>
                <p className="font-semibold">{cls.subject}</p>
                <p className="text-sm text-muted-foreground">{cls.class}</p>
              </div>
              {cls.isNow && (
                <Badge variant="default" className="animate-pulse">
                  Now
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-1">
                <AccessTimeIcon className="h-3 w-3" />
                {cls.time}
              </div>
              <div className="flex items-center gap-1">
                <PlaceIcon className="h-3 w-3" />
                {cls.room}
              </div>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}