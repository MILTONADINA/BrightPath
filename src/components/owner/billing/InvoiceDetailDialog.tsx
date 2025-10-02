import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { format } from "date-fns";

type Invoice = any;

export function InvoiceDetailDialog({
  invoice,
  open,
  onOpenChange,
}: {
  invoice: Invoice;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const lineItems = Array.isArray(invoice.line_items) ? invoice.line_items : [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Invoice {invoice.invoice_number}</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Invoice Header */}
          <div className="flex justify-between items-start">
            <div>
              <div className="text-sm text-muted-foreground">Billing Period</div>
              <div className="font-medium">
                {format(new Date(invoice.billing_period_start), "MMM dd, yyyy")} -{" "}
                {format(new Date(invoice.billing_period_end), "MMM dd, yyyy")}
              </div>
            </div>
            <Badge>{invoice.status}</Badge>
          </div>

          <Separator />

          {/* Line Items */}
          <div>
            <div className="text-sm font-medium mb-3">Line Items</div>
            <div className="space-y-2">
              {lineItems.map((item: any, idx: number) => (
                <div key={idx} className="flex justify-between items-start py-2">
                  <div className="flex-1">
                    <div className="font-medium">{item.description}</div>
                    {item.quantity > 1 && (
                      <div className="text-sm text-muted-foreground">
                        {item.quantity} × KES {item.unit_price.toLocaleString()}
                      </div>
                    )}
                  </div>
                  <div className="font-medium">KES {item.amount.toLocaleString()}</div>
                </div>
              ))}
            </div>
          </div>

          <Separator />

          {/* Totals */}
          <div className="space-y-2">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span>KES {invoice.subtotal.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Tax (16%)</span>
              <span>KES {invoice.tax_amount.toLocaleString()}</span>
            </div>
            <Separator />
            <div className="flex justify-between text-lg font-bold">
              <span>Total Amount</span>
              <span>KES {invoice.total_amount.toLocaleString()}</span>
            </div>
            {invoice.paid_amount > 0 && (
              <>
                <div className="flex justify-between text-green-600">
                  <span>Paid</span>
                  <span>KES {invoice.paid_amount.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-lg font-bold text-orange-600">
                  <span>Balance Due</span>
                  <span>KES {(invoice.total_amount - invoice.paid_amount).toLocaleString()}</span>
                </div>
              </>
            )}
          </div>

          <Separator />

          {/* Payment Info */}
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <div className="text-muted-foreground">Issued Date</div>
              <div className="font-medium">
                {invoice.issued_at ? format(new Date(invoice.issued_at), "MMM dd, yyyy") : "-"}
              </div>
            </div>
            <div>
              <div className="text-muted-foreground">Due Date</div>
              <div className="font-medium">
                {invoice.due_date ? format(new Date(invoice.due_date), "MMM dd, yyyy") : "-"}
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
