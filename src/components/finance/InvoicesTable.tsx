import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Eye, Trash2, Download } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { useIsMobile } from "@/hooks/use-mobile";
import { useNavigate } from "react-router-dom";
import { InvoiceCard } from "./InvoiceCard";
import { useGenerateInvoicePDF } from "@/hooks/useFees";
import { useAuth } from "@/contexts/AuthContext";
import { INVOICE_STATUS } from "@/lib/constants/finance";

interface InvoicesTableProps {
  searchQuery: string;
}

export default function InvoicesTable({ searchQuery }: InvoicesTableProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const generateInvoicePDF = useGenerateInvoicePDF();

  const { data: invoices, isLoading } = useQuery({
    queryKey: ["invoices", searchQuery, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      let query = supabase
        .from("invoices")
        .select(
          `
          *,
          students (
            admission_number,
            profiles (full_name)
          )
        `
        )
        .eq("tenant_id", profile.tenant_id)
        .order("created_at", { ascending: false });

      if (searchQuery && searchQuery.trim()) {
        // Sanitize search query to prevent SQL injection
        const { sanitizeSearchQuery } = await import(
          "@/lib/input-sanitization"
        );
        const sanitizedQuery = sanitizeSearchQuery(searchQuery.trim());
        query = query.or(`invoice_number.ilike.%${sanitizedQuery}%`);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: !!profile?.tenant_id,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.tenant_id) {
        throw new Error("User profile is not fully loaded");
      }
      const { error } = await supabase
        .from("invoices")
        .delete()
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      toast({ title: "Invoice deleted successfully" });
    },
    onError: () => {
      toast({
        title: "Error deleting invoice",
        variant: "destructive",
      });
    },
  });

  const getStatusBadge = (status: string) => {
    const variants: Record<
      string,
      "default" | "secondary" | "destructive" | "outline"
    > = {
      [INVOICE_STATUS.PAID]: "default",
      [INVOICE_STATUS.PARTIAL]: "secondary",
      [INVOICE_STATUS.PENDING]: "outline",
      [INVOICE_STATUS.OVERDUE]: "destructive",
      [INVOICE_STATUS.DRAFT]: "outline",
      [INVOICE_STATUS.CANCELLED]: "outline",
    };
    return <Badge variant={variants[status] ?? "outline"}>{status}</Badge>;
  };

  if (isLoading) {
    return <div className="text-center py-8">Loading invoices...</div>;
  }

  // Mobile card view
  if (isMobile) {
    return (
      <div className="space-y-3">
        {invoices?.map((invoice) => (
          <InvoiceCard
            key={invoice.id}
            invoice={invoice}
            onView={(id) => {
              navigate(`/invoice/${id}`);
            }}
            onDelete={(id) => deleteMutation.mutate(id)}
            onDownload={(id) => {
              generateInvoicePDF.mutate(id, {
                onSuccess: () => {
                  toast({
                    title: "Success",
                    description: "Invoice PDF generated successfully",
                  });
                },
                onError: (error: Error) => {
                  toast({
                    title: "Error",
                    description:
                      error.message || "Failed to generate invoice PDF",
                    variant: "destructive",
                  });
                },
              });
            }}
          />
        ))}
        {(!invoices || invoices.length === 0) && (
          <div className="text-center py-12 border rounded-lg">
            <p className="text-muted-foreground">No invoices found</p>
          </div>
        )}
      </div>
    );
  }

  // Desktop table view
  return (
    <div className="border rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <Table role="table" aria-label="Invoices list">
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Invoice #</TableHead>
              <TableHead scope="col">Student</TableHead>
              <TableHead scope="col">Total Amount</TableHead>
              <TableHead scope="col">Paid Amount</TableHead>
              <TableHead scope="col">Balance</TableHead>
              <TableHead scope="col">Due Date</TableHead>
              <TableHead scope="col">Status</TableHead>
              <TableHead scope="col" className="text-right">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invoices?.map((invoice) => (
              <TableRow key={invoice.id}>
                <TableCell className="font-medium">
                  {invoice.invoice_number}
                </TableCell>
                <TableCell>
                  {/* @ts-expect-error: Joined relation properties may be array or object depending on query */}
                  {invoice.students?.profiles?.full_name}
                  <br />
                  <span className="text-xs text-muted-foreground">
                    {/* @ts-expect-error: Joined relation properties may be array or object depending on query */}
                    {invoice.students?.admission_number}
                  </span>
                </TableCell>
                <TableCell>${invoice.total_amount.toLocaleString()}</TableCell>
                <TableCell>
                  ${(invoice.paid_amount || 0).toLocaleString()}
                </TableCell>
                <TableCell>
                  $
                  {(
                    invoice.total_amount - (invoice.paid_amount || 0)
                  ).toLocaleString()}
                </TableCell>
                <TableCell>
                  {invoice.due_date
                    ? format(new Date(invoice.due_date), "PP")
                    : "-"}
                </TableCell>
                <TableCell>{getStatusBadge(invoice.status)}</TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="View invoice"
                      onClick={() => navigate(`/invoice/${invoice.id}`)}
                    >
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Download invoice"
                      onClick={() => {
                        generateInvoicePDF.mutate(invoice.id, {
                          onSuccess: () => {
                            toast({
                              title: "Success",
                              description: "Invoice PDF generated successfully",
                            });
                          },
                          onError: (error: Error) => {
                            toast({
                              title: "Error",
                              description:
                                error.message ||
                                "Failed to generate invoice PDF",
                              variant: "destructive",
                            });
                          },
                        });
                      }}
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => deleteMutation.mutate(invoice.id)}
                      aria-label="Delete invoice"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {invoices?.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="text-center py-8 text-muted-foreground"
                >
                  No invoices found
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
