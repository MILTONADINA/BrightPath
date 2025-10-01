import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Bell } from "lucide-react";

export function AttendanceAlertsCard() {
  const alerts = [
    {
      id: 1,
      student: "John Kamau",
      class: "Form 3 East",
      issue: "Absent 4 consecutive days",
      severity: "high",
      date: "2025-10-01",
    },
    {
      id: 2,
      student: "Mary Wanjiku",
      class: "Form 2 West",
      issue: "Attendance below 75%",
      severity: "medium",
      date: "2025-09-28",
    },
    {
      id: 3,
      student: "Peter Omondi",
      class: "Form 4 North",
      issue: "Late arrival 5 times this week",
      severity: "low",
      date: "2025-09-30",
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

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" />
            Attendance Alerts
          </CardTitle>
          <Badge variant="destructive">{alerts.length}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {alerts.map((alert) => (
          <Alert key={alert.id} variant={alert.severity === "high" ? "destructive" : "default"}>
            <div className="flex items-start justify-between">
              <div className="space-y-1 flex-1">
                <div className="flex items-center gap-2">
                  <p className="font-semibold">{alert.student}</p>
                  <Badge variant={getSeverityColor(alert.severity)}>
                    {alert.severity}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">{alert.class}</p>
                <AlertDescription>{alert.issue}</AlertDescription>
                <p className="text-xs text-muted-foreground">{alert.date}</p>
              </div>
              <Button size="sm" variant="outline">
                <Bell className="mr-2 h-4 w-4" />
                Notify
              </Button>
            </div>
          </Alert>
        ))}
      </CardContent>
    </Card>
  );
}