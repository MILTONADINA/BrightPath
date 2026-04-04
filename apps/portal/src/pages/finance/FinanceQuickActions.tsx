import AddIcon from "@mui/icons-material/Add";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DownloadIcon from "@mui/icons-material/Download";
import SettingsIcon from "@mui/icons-material/Settings";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Box from "@mui/material/Box";

interface FinanceQuickActionsProps {
  onNavigate: (path: string) => void;
}

export function FinanceQuickActions({ onNavigate }: FinanceQuickActionsProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Quick Actions</CardTitle>
        <CardDescription>Common finance tasks and shortcuts</CardDescription>
      </CardHeader>
      <CardContent>
        <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' }, display: 'grid', gap: 1.5 }}>
          <Button
            variant="outline"
            sx={{ height: 80, display: 'flex', flexDirection: 'column', gap: 1 }}
            onClick={() => onNavigate("/finance/invoices?action=create")}
          >
            <AddIcon sx={{ height: 20, width: 20 }} />
            <span>Create Invoice</span>
          </Button>
          <Button
            variant="outline"
            sx={{ height: 80, display: 'flex', flexDirection: 'column', gap: 1 }}
            onClick={() => onNavigate("/finance/payments?action=record")}
          >
            <CreditCardIcon sx={{ height: 20, width: 20 }} />
            <span>Record Payment</span>
          </Button>
          <Button
            variant="outline"
            sx={{ height: 80, display: 'flex', flexDirection: 'column', gap: 1 }}
            onClick={() => onNavigate("/finance/fee-profiles")}
          >
            <SettingsIcon sx={{ height: 20, width: 20 }} />
            <span>Fee Structure Setup</span>
          </Button>
          <Button
            variant="outline"
            sx={{ height: 80, display: 'flex', flexDirection: 'column', gap: 1 }}
            onClick={() => onNavigate("/finance/reports")}
          >
            <DownloadIcon sx={{ height: 20, width: 20 }} />
            <span>Download Report</span>
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}
