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
import { Button, IconButton, Tooltip } from "@mui/material";
import DownloadIcon from "@mui/icons-material/Download";
import { usePlatformInvoices } from "@/hooks/useSubscriptionBilling";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { InvoiceEditDialog, type Invoice } from "./InvoiceEditDialog";
import { buildPlatformInvoiceView } from "./platform-invoice-view";
import { usePlatformInvoiceOperations } from "./use-platform-invoice-operations";
import { DashboardLayout } from "@/components/DashboardLayout";
import { format } from "date-fns";
import Box from "@mui/material/Box";
import { formatDbDate } from "@/lib/db-calendar-date";
import { formatRecordedMoney } from "./invoice-currency-totals";

export default function InvoiceManagement() {
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [page, setPage] = useState(1);

  const { data: rawPage, isLoading, error, updateInvoice } = usePlatformInvoices(page);
  const { downloadInvoice, resendInvoice, resendingId } = usePlatformInvoiceOperations();

  // The backend subscription-invoice DTO returns `amount` (@db.Decimal → JSON
  // string) and `paid_date` — NOT `total_amount`/`paid_at`. Reading the wrong
  // keys made every amount render 0 and no invoice ever showed as paid.
  const data = useMemo(() => buildPlatformInvoiceView(rawPage), [rawPage]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "paid": return <Badge variant="default" sx={{ bgcolor: 'success.light', color: 'success.main' }}>Paid</Badge>;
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
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress size={32} />
        </Box>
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
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Invoice Management</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            View and manage subscription invoices
          </Box>
        </div>

        {/* Stats */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Invoices</CardTitle>
              <ReceiptIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{data.total}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Collected</CardTitle>
              <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
                {data?.totalRevenue}
              </Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pending</CardTitle>
              <PendingIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>
                {data?.pendingAmount}
              </Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Overdue</CardTitle>
              <ErrorIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>
                {data?.overdueAmount}
              </Box>
            </CardContent>
          </Card>
        </Box>

        {/* Filters */}
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger sx={{ width: 128 }}>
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
        </Box>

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
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredInvoices?.map((invoice) => (
                  <TableRow key={invoice.id} sx={{ bgcolor: invoice.status === "overdue" ? 'error.light' : undefined }}>
                    <TableCell sx={{ fontFamily: 'monospace' }}>{invoice.invoice_number}</TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{invoice.tenant_name}</TableCell>
                    <TableCell>
                      {formatRecordedMoney(invoice.amount, invoice.currency)}
                    </TableCell>
                    <TableCell>{getStatusBadge(invoice.status)}</TableCell>
                    <TableCell>{formatDbDate(invoice.due_date, "MMM d, yyyy")}</TableCell>
                    <TableCell>
                      {invoice.paid_at ? format(new Date(invoice.paid_at), "MMM d, yyyy") : "-"}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                        <Tooltip title="Edit Invoice">
                          <IconButton
                            size="small"
                            onClick={() => { setSelectedInvoice(invoice); setEditDialogOpen(true); }}
                            aria-label={`Edit invoice ${invoice.invoice_number}`}
                          >
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        {invoice.status !== "paid" && (
                          <Tooltip title="Resend Invoice">
                            <span>
                              <IconButton size="small" disabled={resendingId === invoice.id} onClick={() => { void resendInvoice(invoice); /* resendInvoice catches its own errors */ }} aria-label={`Resend invoice ${invoice.invoice_number}`}>
                                <SendIcon fontSize="small" />
                              </IconButton>
                            </span>
                          </Tooltip>
                        )}
                        <Tooltip title="Download Invoice">
                          <IconButton size="small" onClick={() => { void downloadInvoice(invoice); /* downloadInvoice catches its own errors */ }} aria-label={`Download invoice ${invoice.invoice_number}`}>
                            <DownloadIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Box sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 2 }}>
          <Button disabled={page === 1} onClick={() => setPage((value) => value - 1)}>Previous</Button>
          <span>Page {page}</span>
          <Button disabled={!data.hasMore} onClick={() => setPage((value) => value + 1)}>Next</Button>
        </Box>

        {/* Edit Invoice Dialog */}
        <InvoiceEditDialog
          open={editDialogOpen}
          onOpenChange={setEditDialogOpen}
          selectedInvoice={selectedInvoice}
          onInvoiceChange={setSelectedInvoice}
          onSave={(invoice) => updateInvoice.mutate({
            id: invoice.id,
            ...(invoice.status === "pending" || invoice.status === "cancelled"
              ? { status: invoice.status }
              : {}),
            due_date: invoice.due_date.slice(0, 10),
          })}
        />
      </Box>
    </DashboardLayout>
  );
}
