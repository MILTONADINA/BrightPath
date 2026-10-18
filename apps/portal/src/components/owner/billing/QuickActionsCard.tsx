import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import MailIcon from "@mui/icons-material/Mail";
import PeopleIcon from "@mui/icons-material/People";
import { Button } from "@/components/ui/button";
import { Box } from "@mui/material";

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
    { icon: DescriptionIcon, label: "Generate Invoice", description: "Create new subscription invoice", onClick: onGenerateInvoice, color: "primary.main" },
    { icon: CreditCardIcon, label: "Record Payment", description: "Manually record a payment", onClick: onRecordPayment, color: "success.main" },
    { icon: MailIcon, label: "Send Reminders", description: "Email payment reminders", onClick: onSendReminders, color: "secondary.main" },
    { icon: ErrorIcon, label: "View Overdue", description: "Check overdue invoices", onClick: onViewOverdue, color: "error.main" },
    { icon: PeopleIcon, label: "Manage Subscriptions", description: "View all subscriptions", onClick: onManageSubscriptions, color: "warning.main" },
    { icon: DownloadIcon, label: "Export Data", description: "Download billing reports", onClick: onExportData, color: "text.secondary" },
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
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' }, gap: { xs: 1.5, sm: 1.25 } }}>
          {actions.map((action, i) => {
            const Icon = action.icon;
            return (
              <Button
                key={i}
                variant="outline"
                sx={{ height: 'auto', flexDirection: 'column', alignItems: 'flex-start', p: { xs: 3, sm: 2.5, md: 2 }, minHeight: { xs: 120, sm: 110, md: 100 } }}
                onClick={action.onClick}
                disabled={!action.onClick}
                title={action.onClick ? undefined : `${action.label} is not available from this dashboard yet`}
              >
                <Box sx={{ mb: { xs: 1.5, sm: 1.25, md: 1 }, color: action.color }}>
                  <Icon sx={{ height: { xs: 32, sm: 28, md: 24, lg: 20 }, width: { xs: 32, sm: 28, md: 24, lg: 20 } }} />
                </Box>
                <Box sx={{ textAlign: 'left' }}>
                  <Box component="p" sx={{ fontWeight: 500, fontSize: { xs: '1rem', sm: '0.875rem' } }}>{action.label}</Box>
                  <Box component="p" sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' }, color: 'text.secondary', mt: { xs: 0.75, sm: 0.5 } }}>
                    {action.description}
                  </Box>
                </Box>
              </Button>
            );
          })}
        </Box>
      </CardContent>
    </Card>
  );
}
