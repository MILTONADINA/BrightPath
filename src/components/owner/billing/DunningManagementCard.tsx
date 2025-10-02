import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertTriangle, Send, Eye } from "lucide-react";
import { format } from "date-fns";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useState } from "react";

type OverdueInvoice = any;

export function DunningManagementCard({ overdueInvoices }: { overdueInvoices: OverdueInvoice[] }) {
  const queryClient = useQueryClient();
  const [processingId, setProcessingId] = useState<string | null>(null);

  const sendReminder = useMutation({
    mutationFn: async (invoiceId: string) => {
      setProcessingId(invoiceId);
      const { data, error } = await supabase.functions.invoke("process-subscription-dunning", {
        body: { invoiceId },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast.success("Reminder sent successfully");
      queryClient.invalidateQueries({ queryKey: ["subscription-invoices"] });
      setProcessingId(null);
    },
    onError: (error: Error) => {
      toast.error(`Failed to send reminder: ${error.message}`);
      setProcessingId(null);
    },
  });

  const getDaysPastDue = (dueDate: string) => {
    const due = new Date(dueDate);
    const today = new Date();
    const diff = Math.floor((today.getTime() - due.getTime()) / (1000 * 60 * 60 * 24));
    return diff;
  };

  const getSeverityBadge = (days: number) => {
    if (days >= 30) return <Badge variant="destructive">Critical</Badge>;
    if (days >= 14) return <Badge variant="destructive">Urgent</Badge>;
    if (days >= 7) return <Badge className="bg-orange-600">Warning</Badge>;
    return <Badge variant="secondary">Recent</Badge>;
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Dunning Management</CardTitle>
            <CardDescription>Manage overdue invoices and reminders</CardDescription>
          </div>
          <AlertTriangle className="h-5 w-5 text-orange-600" />
        </div>
      </CardHeader>

      <CardContent>
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice</TableHead>
                <TableHead>Organization</TableHead>
                <TableHead>Amount Due</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Days Overdue</TableHead>
                <TableHead>Reminders</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {overdueInvoices.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground">
                    No overdue invoices
                  </TableCell>
                </TableRow>
              ) : (
                overdueInvoices.map((invoice) => {
                  const daysPastDue = getDaysPastDue(invoice.due_date);
                  return (
                    <TableRow key={invoice.id}>
                      <TableCell className="font-medium">{invoice.invoice_number}</TableCell>
                      <TableCell>{invoice.organizations?.name || "-"}</TableCell>
                      <TableCell>
                        KES {(invoice.total_amount - (invoice.paid_amount || 0)).toLocaleString()}
                      </TableCell>
                      <TableCell>{format(new Date(invoice.due_date), "MMM dd, yyyy")}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {getSeverityBadge(daysPastDue)}
                          <span className="text-sm">{daysPastDue} days</span>
                        </div>
                      </TableCell>
                      <TableCell>{invoice.reminder_count || 0}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => sendReminder.mutate(invoice.id)}
                            disabled={processingId === invoice.id}
                          >
                            <Send className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm">
                            <Eye className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        {overdueInvoices.length > 0 && (
          <div className="mt-4 p-4 bg-orange-50 dark:bg-orange-950 rounded-lg">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-orange-600 mt-0.5" />
              <div className="flex-1">
                <div className="font-medium text-orange-900 dark:text-orange-100">
                  {overdueInvoices.length} overdue invoice{overdueInvoices.length > 1 ? "s" : ""}{" "}
                  requiring attention
                </div>
                <div className="text-sm text-orange-700 dark:text-orange-300 mt-1">
                  Total outstanding: KES{" "}
                  {overdueInvoices
                    .reduce(
                      (sum, inv) => sum + (inv.total_amount - (inv.paid_amount || 0)),
                      0
                    )
                    .toLocaleString()}
                </div>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
