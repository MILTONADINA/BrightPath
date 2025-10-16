import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";

interface PaymentsTableProps {
  searchQuery: string;
}

export function PaymentsTable({ searchQuery }: PaymentsTableProps) {
  const { data: payments, isLoading } = useQuery({
    queryKey: ["payments", searchQuery],
    queryFn: async () => {
      let query = supabase
        .from("payments")
        .select(`
          id,
          amount,
          payment_method,
          payment_date,
          reference_number,
          invoice_id,
          invoices!inner(
            invoice_number,
            student_id,
            students!inner(
              profile_id,
              profiles!inner(
                full_name
              )
            )
          )
        `)
        .order("payment_date", { ascending: false });

      if (searchQuery) {
        query = query.or(
          `reference_number.ilike.%${searchQuery}%`
        );
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[...Array(5)].map((_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  }

  if (!payments || payments.length === 0) {
    return (
      <div className="text-center py-12 border rounded-lg">
        <p className="text-muted-foreground">No payments found</p>
      </div>
    );
  }

  return (
    <div className="border rounded-lg">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Invoice</TableHead>
            <TableHead>Student</TableHead>
            <TableHead>Amount</TableHead>
            <TableHead>Method</TableHead>
            <TableHead>Reference</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {payments.map((payment: any) => (
            <TableRow key={payment.id}>
              <TableCell>
                {format(new Date(payment.payment_date), "MMM dd, yyyy")}
              </TableCell>
              <TableCell className="font-medium">
                {payment.invoices.invoice_number}
              </TableCell>
              <TableCell>
                {payment.invoices.students.profiles.full_name}
              </TableCell>
              <TableCell className="font-medium">
                ${Number(payment.amount).toLocaleString()}
              </TableCell>
              <TableCell>
                <Badge variant="outline">
                  {payment.payment_method}
                </Badge>
              </TableCell>
              <TableCell className="text-muted-foreground">
                {payment.reference_number || "—"}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
