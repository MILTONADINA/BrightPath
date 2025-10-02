import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileText, Mail, Download, CreditCard, AlertCircle, Users } from "lucide-react";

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
      icon: FileText,
      label: "Generate Invoice",
      description: "Create new subscription invoice",
      onClick: onGenerateInvoice,
      color: "text-blue-600",
    },
    {
      icon: CreditCard,
      label: "Record Payment",
      description: "Manually record a payment",
      onClick: onRecordPayment,
      color: "text-green-600",
    },
    {
      icon: Mail,
      label: "Send Reminders",
      description: "Email payment reminders",
      onClick: onSendReminders,
      color: "text-purple-600",
    },
    {
      icon: AlertCircle,
      label: "View Overdue",
      description: "Check overdue invoices",
      onClick: onViewOverdue,
      color: "text-red-600",
    },
    {
      icon: Users,
      label: "Manage Subscriptions",
      description: "View all subscriptions",
      onClick: onManageSubscriptions,
      color: "text-orange-600",
    },
    {
      icon: Download,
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
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {actions.map((action, i) => {
            const Icon = action.icon;
            return (
              <Button
                key={i}
                variant="outline"
                className="h-auto flex-col items-start p-4 hover:bg-muted"
                onClick={action.onClick}
              >
                <div className={`mb-2 ${action.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="text-left">
                  <p className="font-medium text-sm">{action.label}</p>
                  <p className="text-xs text-muted-foreground mt-1">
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
