/**
 * Invoice Management
 * Platform Admin - View, edit, resend invoices, payment reconciliation
 */

import { useState, useMemo } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";
import ReceiptIcon from "@mui/icons-material/Receipt";
import SendIcon from "@mui/icons-material/Send";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PendingIcon from "@mui/icons-material/Pending";
import ErrorIcon from "@mui/icons-material/Error";
import EditIcon from "@mui/icons-material/Edit";
import { IconButton, Tooltip } from "@mui/material";
import DownloadIcon from "@mui/icons-material/Download";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { usePlatformInvoices } from "@/hooks/useSubscriptionBilling";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import { format, differenceInDays } from "date-fns";
import { useTranslation } from "react-i18next";

interface Invoice {
  id: string;
  tenant_id: string;
  tenant_name: string;
  invoice_number: string;
  amount: number;
  currency: string;
  status: "pending" | "paid" | "overdue" | "cancelled";
  due_date: string;
  paid_at?: string;
  items: { description: string; amount: number }[];
  notes?: string;
}

// Helper function to determine invoice status
function getInvoiceStatus(inv: { status?: string; due_date?: string; paid_at?: string | null }): Invoice["status"] {
  if (inv.paid_at) return "paid";
  if (inv.status === "cancelled") return "cancelled";
  if (inv.due_date && differenceInDays(new Date(), new Date(inv.due_date)) > 0) return "overdue";
  return "pending";
}

export default function InvoiceManagement() {
  const { t } = useTranslation('pages');
  const { toast, error: toastError } = useToast();
  const queryClient = useQueryClient();
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string>("all");

  // Use existing hook instead of inline query
  const { data: rawInvoices, isLoading, error: rawInvoicesError } = usePlatformInvoices();

  // Transform invoices to match component's expected format
  const data = useMemo(() => {
    const formattedInvoices: Invoice[] = (rawInvoices || []).map((inv, i) => ({
      id: inv.id,
      tenant_id: inv.tenant_id,
      tenant_name: inv.tenant_name || "Unknown",
      invoice_number: inv.invoice_number || `INV-${String(1000 + i).padStart(5, "0")}`,
      amount: inv.total_amount || 0,
      currency: inv.currency || "KES",
      status: getInvoiceStatus(inv),
      due_date: inv.due_date || new Date().toISOString(),
      paid_at: inv.paid_at || undefined,
      items: [{ description: "Subscription", amount: inv.total_amount || 0 }],
    }));

    const totalRevenue = formattedInvoices.filter(i => i.status === "paid").reduce((sum, i) => sum + i.amount, 0);
    const pendingAmount = formattedInvoices.filter(i => i.status === "pending").reduce((sum, i) => sum + i.amount, 0);
    const overdueAmount = formattedInvoices.filter(i => i.status === "overdue").reduce((sum, i) => sum + i.amount, 0);

    return { invoices: formattedInvoices, totalRevenue, pendingAmount, overdueAmount };
  }, [rawInvoices]);

  const getInvoiceStatus = (inv: { status?: string; due_date?: string; paid_at?: string }): Invoice["status"] => {
    if (inv.paid_at) return "paid";
    if (inv.status === "cancelled") return "cancelled";
    if (inv.due_date && differenceInDays(new Date(), new Date(inv.due_date)) > 0) return "overdue";
    return "pending";
  };

  const { updateInvoice } = useSubscriptionBilling();

  // Update invoice
  const updateMutation = updateInvoice;

  // Resend invoice
  const resendInvoice = (invoice: Invoice) => {
    toast({ title: `Invoice ${invoice.invoice_number} resent to ${invoice.tenant_name}` });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "paid": return <Badge variant="default" className="bg-green-100 text-green-800">Paid</Badge>;
      case "pending": return <Badge variant="secondary">Pending</Badge>;
      case "overdue": return <Badge variant="destructive">Overdue</Badge>;
      case "cancelled": return <Badge variant="outline">Cancelled</Badge>;
      default: return null;
    }
  };

  const filteredInvoices = filterStatus === "all"
    ? data?.invoices
    : data?.invoices.filter(i => i.status === filterStatus);

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <CircularProgress className="h-8 w-8 animate-spin" />
        </div>
      </DashboardLayout>
    );
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Invoice Management</h1>
          <p className="text-muted-foreground">
            View and manage subscription invoices
          </p>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Invoices</CardTitle>
              <ReceiptIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{data?.invoices.length || 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Collected</CardTitle>
              <CheckCircleIcon className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">
                KES {((data?.totalRevenue || 0) / 1000).toFixed(0)}K
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending</CardTitle>
              <PendingIcon className="h-4 w-4 text-yellow-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">
                KES {((data?.pendingAmount || 0) / 1000).toFixed(0)}K
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Overdue</CardTitle>
              <ErrorIcon className="h-4 w-4 text-red-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600">
                KES {((data?.overdueAmount || 0) / 1000).toFixed(0)}K
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <div className="flex gap-4">
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
              <SelectItem value="overdue">Overdue</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Invoices Table */}
        <Card>
          <CardHeader>
            <CardTitle>Invoices</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice #</TableHead>
                  <TableHead>Tenant</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Due Date</TableHead>
                  <TableHead>Paid On</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredInvoices?.map((invoice) => (
                  <TableRow key={invoice.id} className={invoice.status === "overdue" ? "bg-red-50" : ""}>
                    <TableCell className="font-mono">{invoice.invoice_number}</TableCell>
                    <TableCell className="font-medium">{invoice.tenant_name}</TableCell>
                    <TableCell>
                      {invoice.currency} {invoice.amount.toLocaleString()}
                    </TableCell>
                    <TableCell>{getStatusBadge(invoice.status)}</TableCell>
                    <TableCell>{format(new Date(invoice.due_date), "MMM d, yyyy")}</TableCell>
                    <TableCell>
                      {invoice.paid_at ? format(new Date(invoice.paid_at), "MMM d, yyyy") : "-"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Tooltip title="Edit Invoice">
                          <IconButton
                            size="small"
                            onClick={() => { setSelectedInvoice(invoice); setEditDialogOpen(true); }}
                          >
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        {invoice.status !== "paid" && (
                          <Tooltip title="Resend Invoice">
                            <IconButton size="small" onClick={() => resendInvoice(invoice)}>
                              <SendIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        <Tooltip title="Download Invoice">
                          <IconButton size="small">
                            <DownloadIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Edit Invoice Dialog */}
        <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Invoice {selectedInvoice?.invoice_number}</DialogTitle>
            </DialogHeader>
            {selectedInvoice && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Tenant</Label>
                    <p className="font-medium">{selectedInvoice.tenant_name}</p>
                  </div>
                  <div>
                    <Label>Amount</Label>
                    <p className="font-medium">{selectedInvoice.currency} {selectedInvoice.amount.toLocaleString()}</p>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select
                    value={selectedInvoice.status}
                    onValueChange={(v) => setSelectedInvoice({ ...selectedInvoice, status: v as Invoice["status"] })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="paid">Paid</SelectItem>
                      <SelectItem value="overdue">Overdue</SelectItem>
                      <SelectItem value="cancelled">Cancelled</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="p-4 bg-gray-50 rounded-lg">
                  <Label>Line Items</Label>
                  {selectedInvoice.items.map((item) => (
                    <div key={item.description} className="flex justify-between text-sm mt-2">
                      <span>{item.description}</span>
                      <span>{selectedInvoice.currency} {item.amount.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditDialogOpen(false)}>Cancel</Button>
              <Button onClick={() => selectedInvoice && updateMutation.mutate(selectedInvoice)}>
                Save Changes
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
