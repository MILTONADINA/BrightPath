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

export function BillingHistoryCard({ history }: { history: BillingHistoryItem[] }) {
  const getEventIcon = (eventType: string) => {
    switch (eventType) {
      case "invoice_generated":
        return <DescriptionIcon className="h-4 w-4 text-muted-foreground" />;
      case "payment_received":
        return <AttachMoneyIcon className="h-4 w-4 text-muted-foreground" />;
      case "reminder_sent":
        return <ErrorIcon className="h-4 w-4 text-muted-foreground" />;
      case "invoice_paid":
        return <CheckCircleIcon className="h-4 w-4 text-muted-foreground" />;
      case "invoice_overdue":
        return <ErrorIcon className="h-4 w-4 text-muted-foreground" />;
      default:
        return <AccessTimeIcon className="h-4 w-4 text-muted-foreground" />;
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
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Billing Activity</CardTitle>
            <CardDescription>Recent billing events and actions</CardDescription>
          </div>
          <AccessTimeIcon className="h-5 w-5 text-muted-foreground" />
        </div>
      </CardHeader>

      <CardContent>
        <ScrollArea className="h-[400px] pr-4">
          <div className="space-y-4">
            {history.length === 0 ? (
              <div className="text-center text-muted-foreground py-8">
                No billing activity found
              </div>
            ) : (
              history.map((item) => (
                <div key={item.id} className="flex gap-3 pb-4 border-b last:border-0">
                  <div className="mt-1">{getEventIcon(item.event_type)}</div>
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center justify-between">
                      <div className="font-medium">{item.description}</div>
                      <Badge variant={getEventBadgeVariant(item.event_type)}>
                        {item.event_type.replace(/_/g, " ")}
                      </Badge>
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {format(new Date(item.created_at), "MMM dd, yyyy 'at' h:mm a")}
                    </div>
                    {item.metadata !== undefined && item.metadata !== null && typeof item.metadata === 'object' ? (
                      <div className="text-xs text-muted-foreground font-mono bg-muted p-2 rounded mt-2 overflow-x-auto">
                        <pre className="whitespace-pre-wrap">{String(JSON.stringify(item.metadata, null, 2))}</pre>
                      </div>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
