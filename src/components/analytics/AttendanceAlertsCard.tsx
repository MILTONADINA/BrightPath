import { useState } from "react";
import Box from "@mui/material/Box";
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
    { id: 1, student: "John Kamau", studentId: "student-1", class: "Form 3 East", issue: "Absent 4 consecutive days", severity: "high", date: "2025-10-01" },
    { id: 2, student: "Mary Wanjiku", studentId: "student-2", class: "Form 2 West", issue: "Attendance below 75%", severity: "medium", date: "2025-09-28" },
    { id: 3, student: "Peter Omondi", studentId: "student-3", class: "Form 4 North", issue: "Late arrival 5 times this week", severity: "low", date: "2025-09-30" },
  ];

  const getNotificationRoute = (_alert: AttendanceAlert) => {
    if (hasRole('teacher')) return { route: 'Class Teacher', description: 'Class teacher will be notified and can contact parents', icon: '' };
    else if (hasRole('hod')) return { route: 'Department Teachers', description: 'Teachers in your department will be notified', icon: '' };
    else if (hasRole('admin') || hasRole('principal')) return { route: 'Direct Communication', description: 'You can notify class teacher, parents, or both', icon: '' };
    return { route: 'Staff', description: 'Relevant staff will be notified', icon: '' };
  };

  const handleNotify = (alert: AttendanceAlert) => {
    setSelectedAlert(alert);
    setShowCommunicationDialog(true);
    const route = getNotificationRoute(alert);
    toast.info(`Opening communication to ${route.route}`, { description: route.description });
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "high": return "destructive";
      case "medium": return "secondary";
      case "low": return "outline";
      default: return "default";
    }
  };

  return (
    <>
      <Card>
        <CardHeader sx={{ p: { md: 2 } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: { md: 1 }, fontSize: { md: '1.125rem' } }}>
              <WarningIcon sx={{ height: { md: 20 }, width: { md: 20 } }} />
              Attendance Alerts
            </CardTitle>
            <Badge variant="destructive" sx={{ fontSize: { sm: '0.875rem' } }}>{alerts.length}</Badge>
          </Box>
        </CardHeader>
        <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 }, p: { md: 2 } }}>
          {alerts.map((alert) => {
            const route = getNotificationRoute(alert);
            return (
              <Alert key={alert.id} variant={alert.severity === "high" ? "destructive" : "default"} sx={{ p: { sm: 2 } }}>
                <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: 'flex-start', justifyContent: 'space-between', gap: { xs: 2.5, sm: 2 } }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1, sm: 0.75, md: 0.5 }, flex: 1 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 }, flexWrap: 'wrap' }}>
                      <Box component="p" sx={{ fontWeight: 600, fontSize: { xs: '1.125rem', sm: '1rem' } }}>{alert.student}</Box>
                      <Badge variant={getSeverityColor(alert.severity)} sx={{ fontSize: { sm: '0.75rem' } }}>
                        {alert.severity}
                      </Badge>
                    </Box>
                    <Box component="p" sx={{ fontSize: { xs: '1rem', sm: '0.875rem' }, color: 'text.secondary' }}>{alert.class}</Box>
                    <AlertDescription sx={{ fontSize: { sm: '0.875rem' } }}>{alert.issue}</AlertDescription>
                    <Box component="p" sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' }, color: 'text.secondary' }}>{alert.date}</Box>
                  </Box>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleNotify(alert)}
                          sx={{ width: { sm: 'auto' }, minHeight: { sm: '40px' }, fontSize: { sm: '0.875rem' } }}
                        >
                          <NotificationsIcon sx={{ mr: 1, height: { sm: 16 }, width: { sm: 16 } }} />
                          Notify
                          <ArrowForwardIcon sx={{ ml: 1, height: { sm: 12 }, width: { sm: 12 } }} />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent side="left" sx={{ maxWidth: 'xs' }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1, sm: 0.5 } }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 }, fontWeight: 600, fontSize: { xs: '1rem', sm: '0.875rem' } }}>
                            <Box component="span">{route.icon}</Box>
                            <Box component="span">{route.route}</Box>
                          </Box>
                          <Box component="p" sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' }, color: 'text.secondary' }}>{route.description}</Box>
                        </Box>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </Box>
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

  const getPrefilledMessage = () => {
    if (!alert) return { subject: "", body: "", recipientType: "staff" as const };
    const subject = `Attendance Alert: ${alert.student}`;
    let body = `Dear Recipient,\n\nThis is to notify you about an attendance concern for ${alert.student} from ${alert.class}.\n\nIssue: ${alert.issue}\nDate Recorded: ${alert.date}\nSeverity: ${alert.severity.toUpperCase()}\n\n`;
    let recipientType: "students" | "parents" | "staff" = "staff";
    if (hasRole('teacher')) {
      body += `As the subject teacher, I'm bringing this to your attention for appropriate follow-up with the parents/guardians.\n\n`;
      recipientType = "staff";
    } else if (hasRole('admin') || hasRole('principal')) {
      body += `Please take appropriate action to follow up on this attendance matter.\n\n`;
      recipientType = "parents";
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
