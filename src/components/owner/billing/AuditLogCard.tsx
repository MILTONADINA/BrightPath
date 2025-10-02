import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { FileText, User, Calendar, Search } from "lucide-react";
import { useState } from "react";
import { format } from "date-fns";

const SAMPLE_AUDIT_LOGS = [
  {
    id: "1",
    action: "invoice_generated",
    user: "System",
    details: "Generated invoice SUB-2025-001 for Organization ABC",
    timestamp: new Date().toISOString(),
    metadata: { invoiceId: "inv-123", amount: 15000 },
  },
  {
    id: "2",
    action: "payment_recorded",
    user: "admin@school.com",
    details: "Recorded M-Pesa payment of KES 15,000",
    timestamp: new Date(Date.now() - 3600000).toISOString(),
    metadata: { paymentId: "pay-456", method: "mpesa" },
  },
  {
    id: "3",
    action: "invoice_cancelled",
    user: "admin@school.com",
    details: "Cancelled invoice SUB-2025-002",
    timestamp: new Date(Date.now() - 7200000).toISOString(),
    metadata: { invoiceId: "inv-789" },
  },
];

export function AuditLogCard() {
  const [searchTerm, setSearchTerm] = useState("");
  const [logs] = useState(SAMPLE_AUDIT_LOGS);

  const filteredLogs = logs.filter(log =>
    log.details.toLowerCase().includes(searchTerm.toLowerCase()) ||
    log.user.toLowerCase().includes(searchTerm.toLowerCase()) ||
    log.action.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getActionColor = (action: string) => {
    if (action.includes("generated") || action.includes("recorded")) return "default";
    if (action.includes("cancelled") || action.includes("failed")) return "destructive";
    return "secondary";
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Audit Log</CardTitle>
            <CardDescription>Track all billing activities and changes</CardDescription>
          </div>
          <FileText className="h-5 w-5 text-muted-foreground" />
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search audit logs..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
          />
        </div>

        <ScrollArea className="h-[400px]">
          <div className="space-y-3">
            {filteredLogs.map((log) => (
              <div key={log.id} className="p-4 border rounded-lg space-y-2">
                <div className="flex items-center justify-between">
                  <Badge variant={getActionColor(log.action) as any}>
                    {log.action.replace(/_/g, " ").toUpperCase()}
                  </Badge>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Calendar className="h-3 w-3" />
                    {format(new Date(log.timestamp), "MMM dd, yyyy 'at' h:mm a")}
                  </div>
                </div>

                <div className="text-sm">{log.details}</div>

                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <User className="h-3 w-3" />
                    {log.user}
                  </div>
                  {log.metadata && (
                    <div className="font-mono">
                      {Object.entries(log.metadata)
                        .map(([key, value]) => `${key}: ${value}`)
                        .join(", ")}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
