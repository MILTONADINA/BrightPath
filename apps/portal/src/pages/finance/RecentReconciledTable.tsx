import Box from "@mui/material/Box";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDbDate } from "@/lib/db-calendar-date";
import { formatCurrency } from "@/lib/utils";

interface Payment {
  id: string;
  receipt_number?: string;
  payment_reference?: string | null;
  amount?: string;
  currency?: string | null;
  payment_date?: string;
  students?: { first_name?: string; last_name?: string; admission_number?: string } | null;
  invoices?: { invoice_number?: string } | null;
}

interface RecentReconciledTableProps {
  payments: Payment[];
}

export function RecentReconciledTable({ payments }: RecentReconciledTableProps) {
  if (!payments || payments.length === 0) return null;

  return (
    <div>
      <Box component="h3" sx={{ fontWeight: 500, mb: 1.5 }}>Recently Reconciled</Box>
      <Box sx={{ border: 1, borderColor: 'divider', borderRadius: '8px' }}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Payment Ref</TableHead>
              <TableHead>Student</TableHead>
              <TableHead>Invoice</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>M-Pesa Receipt</TableHead>
              <TableHead>Paid At</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments.map((payment) => {
              const displayRef = payment.receipt_number || "N/A";
              const mpesaRef = payment.payment_reference || "N/A";

              return (
                <TableRow key={payment.id}>
                  <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{displayRef}</TableCell>
                  <TableCell>
                    {`${payment.students?.first_name ?? ''} ${payment.students?.last_name ?? ''}`.trim() || "N/A"}
                    <br />
                    <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      {payment.students?.admission_number || ""}
                    </Box>
                  </TableCell>
                  <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{payment.invoices?.invoice_number || "N/A"}</TableCell>
                  <TableCell>
                    {payment.currency
                      ? formatCurrency(payment.amount ?? '0.00', payment.currency)
                      : "Currency unavailable"}
                  </TableCell>
                  <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem', color: 'success.main' }}>{mpesaRef}</TableCell>
                  <TableCell sx={{ fontSize: '0.875rem' }}>
                    {formatDbDate(payment.payment_date, "PP", "N/A")}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Box>
    </div>
  );
}
