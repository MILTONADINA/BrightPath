import { useState } from "react";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import NotificationsIcon from "@mui/icons-material/Notifications";
import WarningIcon from "@mui/icons-material/Warning";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { CreateCommunicationDialog } from "@/components/communication/CommunicationDialog";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

interface AttendanceAlert {
  id: number;
  student: string;
  studentId: string;
  class: string;
  issue: string;
  severity: "high" | "medium" | "low";
  date: string;
}

export function AttendanceAlertsCard() {
  const { hasRole } = useAuth();
  const [selectedAlert, setSelectedAlert] = useState<AttendanceAlert | null>(null);
  const [showCommunicationDialog, setShowCommunicationDialog] = useState(false);

  const alerts: AttendanceAlert[] = [
    {
      id: 1,
      student: "John Kamau",
      studentId: "student-1",
      class: "Form 3 East",
      issue: "Absent 4 consecutive days",
      severity: "high",
      date: "2025-10-01",
    },
    {
      id: 2,
      student: "Mary Wanjiku",
      studentId: "student-2",
      class: "Form 2 West",
      issue: "Attendance below 75%",
      severity: "medium",
      date: "2025-09-28",
    },
    {
      id: 3,
      student: "Peter Omondi",
      studentId: "student-3",
      class: "Form 4 North",
      issue: "Late arrival 5 times this week",
      severity: "low",
      date: "2025-09-30",
    },
  ];

  const getNotificationRoute = (_alert: AttendanceAlert) => {
    if (hasRole('teacher')) {
      return {
        route: 'Class Teacher',
        description: 'Class teacher will be notified and can contact parents',
        icon: '👨‍🏫'
      };
    } else if (hasRole('hod')) {
      return {
        route: 'Department Teachers',
        description: 'Teachers in your department will be notified',
        icon: '📋'
      };
    } else if (hasRole('admin') || hasRole('principal')) {
      return {
        route: 'Direct Communication',
        description: 'You can notify class teacher, parents, or both',
        icon: '📢'
      };
    }
    return {
      route: 'Staff',
      description: 'Relevant staff will be notified',
      icon: '👥'
    };
  };

  const handleNotify = (alert: AttendanceAlert) => {
    setSelectedAlert(alert);
    setShowCommunicationDialog(true);

    // Show a toast indicating the communication route
    const route = getNotificationRoute(alert);
    toast.info(`Opening communication to ${route.route}`, {
      description: route.description,
    });
  };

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
    <>
      <Card>
        <CardHeader className="p-6 sm:p-5 md:p-4">
          <div className="flex items-center justify-between gap-4">
            <CardTitle className="flex items-center gap-3 sm:gap-2.5 md:gap-2 text-2xl sm:text-xl md:text-lg">
              <WarningIcon className="h-7 w-7 sm:h-6 sm:w-6 md:h-5 md:w-5" />
              Attendance Alerts
            </CardTitle>
            <Badge variant="destructive" className="text-base sm:text-sm">{alerts.length}</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-5 sm:space-y-4 p-6 sm:p-5 md:p-4">
          {alerts.map((alert) => {
            const route = getNotificationRoute(alert);
            return (
              <Alert key={alert.id} variant={alert.severity === "high" ? "destructive" : "default"} className="p-5 sm:p-4">
                <div className="flex flex-col sm:flex-row items-start justify-between gap-5 sm:gap-4">
                  <div className="space-y-2 sm:space-y-1.5 md:space-y-1 flex-1">
                    <div className="flex items-center gap-3 sm:gap-2 flex-wrap">
                      <p className="font-semibold text-lg sm:text-base">{alert.student}</p>
                      <Badge variant={getSeverityColor(alert.severity)} className="text-sm sm:text-xs">
                        {alert.severity}
                      </Badge>
                    </div>
                    <p className="text-base sm:text-sm text-muted-foreground">{alert.class}</p>
                    <AlertDescription className="text-base sm:text-sm">{alert.issue}</AlertDescription>
                    <p className="text-sm sm:text-xs text-muted-foreground">{alert.date}</p>
                  </div>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleNotify(alert)}
                          className="w-full sm:w-auto min-h-[44px] sm:min-h-[40px] touch-manipulation text-base sm:text-sm"
                        >
                          <NotificationsIcon className="mr-2 h-5 w-5 sm:h-4 sm:w-4" />
                          Notify
                          <ArrowForwardIcon className="ml-2 h-4 w-4 sm:h-3 sm:w-3" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent side="left" className="max-w-xs">
                        <div className="space-y-2 sm:space-y-1">
                          <div className="flex items-center gap-3 sm:gap-2 font-semibold text-base sm:text-sm">
                            <span>{route.icon}</span>
                            <span>{route.route}</span>
                          </div>
                          <p className="text-sm sm:text-xs text-muted-foreground">{route.description}</p>
                        </div>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
              </Alert>
            );
          })}
        </CardContent>
      </Card>

      <AttendanceNotificationDialog
        open={showCommunicationDialog}
        onOpenChange={setShowCommunicationDialog}
        alert={selectedAlert}
      />
    </>
  );
}

interface AttendanceNotificationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  alert: AttendanceAlert | null;
}

function AttendanceNotificationDialog({ open, onOpenChange, alert }: AttendanceNotificationDialogProps) {
  const { hasRole } = useAuth();

  // Generate pre-filled message based on alert
  const getPrefilledMessage = () => {
    if (!alert) return { subject: "", body: "", recipientType: "staff" as const };

    const severityEmoji = alert.severity === "high" ? "🚨" : alert.severity === "medium" ? "⚠️" : "ℹ️";
    const subject = `${severityEmoji} Attendance Alert: ${alert.student}`;

    let body = `Dear Recipient,\n\n`;
    body += `This is to notify you about an attendance concern for ${alert.student} from ${alert.class}.\n\n`;
    body += `Issue: ${alert.issue}\n`;
    body += `Date Recorded: ${alert.date}\n`;
    body += `Severity: ${alert.severity.toUpperCase()}\n\n`;

    let recipientType: "students" | "parents" | "staff" = "staff";

    if (hasRole('teacher')) {
      body += `As the subject teacher, I'm bringing this to your attention for appropriate follow-up with the parents/guardians.\n\n`;
      recipientType = "staff"; // Notify class teacher
    } else if (hasRole('admin') || hasRole('principal')) {
      body += `Please take appropriate action to follow up on this attendance matter.\n\n`;
      recipientType = "parents"; // Can notify parents directly
    }

    body += `Thank you for your attention to this matter.\n\nBest regards`;

    return { subject, body, recipientType };
  };

  if (!alert) return null;

  const prefilled = getPrefilledMessage();

  return (
    <CreateCommunicationDialog
      open={open}
      onOpenChange={onOpenChange}
      initialMessage={{
        parentId: "",
        subject: prefilled.subject,
        body: prefilled.body,
        recipientType: prefilled.recipientType,
      }}
    />
  );
}
