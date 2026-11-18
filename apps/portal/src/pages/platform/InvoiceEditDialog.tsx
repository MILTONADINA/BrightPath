/**
 * Invoice Edit Dialog
 * Extracted from InvoiceManagement for editing invoice details
 */

import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import { formatRecordedMoney } from "./invoice-currency-totals";

interface Invoice {
  id: string;
  tenant_id: string;
  tenant_name: string;
  invoice_number: string;
  amount: string;
  currency: string | null;
  status: "pending" | "paid" | "overdue" | "cancelled";
  due_date: string;
  paid_at?: string;
  items: { description: string; amount: string }[];
  notes?: string;
}

interface InvoiceEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedInvoice: Invoice | null;
  onInvoiceChange: (invoice: Invoice) => void;
  onSave: (invoice: Invoice) => void;
}

export function InvoiceEditDialog({
  open,
  onOpenChange,
  selectedInvoice,
  onInvoiceChange,
  onSave,
}: InvoiceEditDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invoice {selectedInvoice?.invoice_number}</DialogTitle>
        </DialogHeader>
        {selectedInvoice && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <div>
                <Label>Tenant</Label>
                <Box component="p" sx={{ fontWeight: 500 }}>{selectedInvoice.tenant_name}</Box>
              </div>
              <div>
                <Label>Amount</Label>
                <Box component="p" sx={{ fontWeight: 500 }}>{formatRecordedMoney(selectedInvoice.amount, selectedInvoice.currency)}</Box>
              </div>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Status</Label>
              <Select
                value={selectedInvoice.status}
                onValueChange={(v) => onInvoiceChange({ ...selectedInvoice, status: v as Invoice["status"] })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Due date</Label>
              <TextField
                type="date"
                size="small"
                value={selectedInvoice.due_date.slice(0, 10)}
                onChange={(event) => onInvoiceChange({
                  ...selectedInvoice,
                  due_date: event.target.value,
                })}
              />
            </Box>
            <Box sx={{ p: 2, bgcolor: 'gray.50', borderRadius: '8px' }}>
              <Label>Line Items</Label>
              {selectedInvoice.items.map((item) => (
                <Box key={item.description} sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem', mt: 1 }}>
                  <span>{item.description}</span>
                  <span>{formatRecordedMoney(item.amount, selectedInvoice.currency)}</span>
                </Box>
              ))}
            </Box>
          </Box>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => selectedInvoice && onSave(selectedInvoice)}>
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export type { Invoice };
