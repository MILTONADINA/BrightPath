import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import MailIcon from "@mui/icons-material/Mail";
import PeopleIcon from "@mui/icons-material/People";
import { Button } from "@/components/ui/button";

interface QuickActionsCardProps {
  onGenerateInvoice?: () => void;
  onSendReminders?: () => void;
  onExportData?: () => void;
  onRecordPayment?: () => void;
  onViewOverdue?: () => void;
  onManageSubscriptions?: () => void;
}

export function QuickActionsCard({
  onGenerateInvoice,
  onSendReminders,
  onExportData,
  onRecordPayment,
  onViewOverdue,
  onManageSubscriptions,
}: QuickActionsCardProps) {
  const actions = [
    {
      icon: DescriptionIcon,
      label: "Generate Invoice",
      description: "Create new subscription invoice",
      onClick: onGenerateInvoice,
      color: "text-blue-600",
    },
    {
      icon: CreditCardIcon,
      label: "Record Payment",
      description: "Manually record a payment",
      onClick: onRecordPayment,
      color: "text-green-600",
    },
    {
      icon: MailIcon,
      label: "Send Reminders",
      description: "Email payment reminders",
      onClick: onSendReminders,
      color: "text-purple-600",
    },
    {
      icon: ErrorIcon,
      label: "View Overdue",
      description: "Check overdue invoices",
      onClick: onViewOverdue,
      color: "text-red-600",
    },
    {
      icon: PeopleIcon,
      label: "Manage Subscriptions",
      description: "View all subscriptions",
      onClick: onManageSubscriptions,
      color: "text-orange-600",
    },
    {
      icon: DownloadIcon,
      label: "Export Data",
      description: "Download billing reports",
      onClick: onExportData,
      color: "text-gray-600",
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Quick Actions</CardTitle>
        <CardDescription>
          Common billing tasks and operations
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 sm:gap-2.5">
          {actions.map((action, i) => {
            const Icon = action.icon;
            return (
              <Button
                key={i}
                variant="outline"
                className="h-auto flex-col items-start p-6 sm:p-5 md:p-4 hover:bg-muted touch-manipulation min-h-[120px] sm:min-h-[110px] md:min-h-[100px]"
                onClick={action.onClick}
              >
                <div className={`mb-3 sm:mb-2.5 md:mb-2 ${action.color}`}>
                  <Icon className="h-8 w-8 sm:h-7 sm:w-7 md:h-6 md:w-6 lg:h-5 lg:w-5" />
                </div>
                <div className="text-left">
                  <p className="font-medium text-base sm:text-sm">{action.label}</p>
                  <p className="text-sm sm:text-xs text-muted-foreground mt-1.5 sm:mt-1">
                    {action.description}
                  </p>
                </div>
              </Button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
