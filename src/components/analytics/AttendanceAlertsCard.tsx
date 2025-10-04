import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { AlertTriangle, Bell, ArrowRight } from "lucide-react";
import { CreateCommunicationDialog } from "@/components/communication/CommunicationDialog";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

export function AttendanceAlertsCard() {
  const { hasRole } = useAuth();
  const [selectedAlert, setSelectedAlert] = useState<any>(null);
  const [showCommunicationDialog, setShowCommunicationDialog] = useState(false);

  const alerts = [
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

  const getNotificationRoute = (alert: any) => {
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

  const handleNotify = (alert: any) => {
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
          {alerts.map((alert) => {
            const route = getNotificationRoute(alert);
            return (
              <Alert key={alert.id} variant={alert.severity === "high" ? "destructive" : "default"}>
                <div className="flex items-start justify-between gap-4">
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
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => handleNotify(alert)}
                        >
                          <Bell className="mr-2 h-4 w-4" />
                          Notify
                          <ArrowRight className="ml-2 h-3 w-3" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent side="left" className="max-w-xs">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 font-semibold">
                            <span>{route.icon}</span>
                            <span>{route.route}</span>
                          </div>
                          <p className="text-xs text-muted-foreground">{route.description}</p>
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
  alert: any;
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
      initialSubject={prefilled.subject}
      initialBody={prefilled.body}
      initialRecipientType={prefilled.recipientType}
    />
  );
}