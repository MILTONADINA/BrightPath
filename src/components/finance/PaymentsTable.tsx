import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Eye, Download } from "lucide-react";
import { format } from "date-fns";

interface PaymentsTableProps {
  searchQuery: string;
}

export default function PaymentsTable({ searchQuery }: PaymentsTableProps) {
  const { data: payments, isLoading } = useQuery({
    queryKey: ["payments", searchQuery],
    queryFn: async () => {
      const query = supabase
        .from("payments")
        .select(`
          *,
          invoices (
            invoice_number,
            students (
              admission_number,
              profiles (full_name)
            )
          )
        `)
        .order("payment_date", { ascending: false})
        .limit(100);

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });

  const getMethodBadge = (method: string) => {
    return <Badge variant="outline">{method}</Badge>;
  };

  if (isLoading) {
    return <div className="text-center py-8">Loading payments...</div>;
  }

  return (
    <div className="border rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <Table role="table" aria-label="Payments list">
          <TableHeader>
        <TableRow>
          <TableHead>Payment Date</TableHead>
          <TableHead>Student</TableHead>
          <TableHead>Invoice #</TableHead>
          <TableHead>Amount</TableHead>
          <TableHead>Method</TableHead>
          <TableHead>Reference</TableHead>
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {payments?.map((payment) => (
          <TableRow key={payment.id}>
            <TableCell>
              {payment.created_at ? format(new Date(payment.created_at), "PP") : "-"}
            </TableCell>
            <TableCell>
              {payment.invoices?.students?.profiles?.full_name}
              <br />
              <span className="text-xs text-muted-foreground">
                {payment.invoices?.students?.admission_number}
              </span>
            </TableCell>
            <TableCell className="font-medium">
              {payment.invoices?.invoice_number}
            </TableCell>
            <TableCell className="font-semibold">
              ${payment.amount.toLocaleString()}
            </TableCell>
            <TableCell>{getMethodBadge(payment.method)}</TableCell>
            <TableCell className="text-xs text-muted-foreground">
              {payment.idempotency_key || "-"}
            </TableCell>
            <TableCell className="text-right">
              <div className="flex justify-end gap-2">
                <Button variant="ghost" size="icon" aria-label="View payment">
                  <Eye className="h-4 w-4" aria-hidden="true" />
                </Button>
                <Button variant="ghost" size="icon" aria-label="Download payment receipt">
                  <Download className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </TableCell>
          </TableRow>
        ))}
        {payments?.length === 0 && (
          <TableRow>
            <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
              No payments found
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
      </div>
    </div>
  );
}
