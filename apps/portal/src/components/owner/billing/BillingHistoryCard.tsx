import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { BillingHistoryItem } from "@/types/common";
import { Box } from "@mui/material";

export function BillingHistoryCard({ history }: { history: BillingHistoryItem[] }) {
  const getEventIcon = (eventType: string) => {
    switch (eventType) {
      case "invoice_generated":
        return <DescriptionIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />;
      case "payment_received":
        return <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />;
      case "reminder_sent":
        return <ErrorIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />;
      case "invoice_paid":
        return <CheckCircleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />;
      case "invoice_overdue":
        return <ErrorIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />;
      default:
        return <AccessTimeIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />;
    }
  };

  const getEventBadgeVariant = (eventType: string): "default" | "destructive" | "secondary" | "outline" => {
    switch (eventType) {
      case "invoice_paid":
      case "payment_received":
        return "default";
      case "invoice_overdue":
        return "destructive";
      case "reminder_sent":
        return "secondary";
      default:
        return "outline";
    }
  };

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box>
            <CardTitle>Billing Activity</CardTitle>
            <CardDescription>Recent billing events and actions</CardDescription>
          </Box>
          <AccessTimeIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
        </Box>
      </CardHeader>

      <CardContent>
        <ScrollArea sx={{ height: '400px', pr: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {history.length === 0 ? (
              <Box sx={{ textAlign: 'center', color: 'text.secondary', py: 4 }}>
                No billing activity found
              </Box>
            ) : (
              history.map((item) => (
                <Box key={item.id} sx={{ display: 'flex', gap: 1.5, pb: 2, borderBottom: 1, borderColor: 'divider', '&:last-child': { border: 'none' } }}>
                  <Box sx={{ mt: 0.5 }}>{getEventIcon(item.event_type)}</Box>
                  <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Box sx={{ fontWeight: 500 }}>{item.description}</Box>
                      <Badge variant={getEventBadgeVariant(item.event_type)}>
                        {item.event_type.replace(/_/g, " ")}
                      </Badge>
                    </Box>
                    <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {format(new Date(item.created_at), "MMM dd, yyyy 'at' h:mm a")}
                    </Box>
                    {item.metadata !== undefined && item.metadata !== null && typeof item.metadata === 'object' ? (
                      <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', fontFamily: 'monospace', bgcolor: 'grey.100', p: 1, borderRadius: 1, mt: 1, overflowX: 'auto' }}>
                        <Box component="pre" sx={{ whiteSpace: 'pre-wrap' }}>{String(JSON.stringify(item.metadata, null, 2))}</Box>
                      </Box>
                    ) : null}
                  </Box>
                </Box>
              ))
            )}
          </Box>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
