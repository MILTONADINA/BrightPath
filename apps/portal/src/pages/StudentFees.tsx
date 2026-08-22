import { useState } from "react";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import ErrorIcon from "@mui/icons-material/Error";
import ReceiptIcon from "@mui/icons-material/Receipt";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import {
  fetchStudentIdByProfile,
  fetchStudentInvoices,
} from "@/lib/api/students";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/formatters";
import { MpesaPaymentDialog } from "@/components/fees/MpesaPaymentDialog";
import Box from "@mui/material/Box";
import MuiAlert from "@mui/material/Alert";
import { formatDbDate } from "@/lib/db-calendar-date";

export default function StudentFees() {
  const { profile } = useAuth();
  const [selectedInvoice, setSelectedInvoice] = useState<{
    id: string;
    invoice_number: string;
    total_amount: number;
    paid_amount: number;
    balance: number;
    status: string;
    due_date: string;
  } | null>(null);
  const [mpesaDialogOpen, setMpesaDialogOpen] = useState(false);

  const { data: studentData, isLoading: studentLoading, error: studentError } = useQuery({
    queryKey: ["student-profile", profile?.id],
    queryFn: async () => {
      const data = await fetchStudentIdByProfile(profile!.id!);
      if (!data) {
        throw new Error('Student record not found. This account may not be linked to a student profile.');
      }
      return data;
    },
    enabled: !!profile?.id,
  });

  const { data: invoices, isLoading: invoicesLoading, error: invoicesError } = useQuery({
    queryKey: ["student-invoices", studentData?.id],
    queryFn: () => fetchStudentInvoices(studentData!.id),
    enabled: !!studentData?.id,
  });

  if (studentLoading || invoicesLoading) {
    return <LoadingSpinner />;
  }

  if (studentError || invoicesError) {
    const errorMessage = studentError?.message || invoicesError?.message || "An unexpected error occurred";
    return (
      <Box sx={{ px: { xs: 3, sm: 2 }, py: { xs: 5, sm: 4 }, maxWidth: 'lg', mx: 'auto' }}>
        <MuiAlert severity="error" sx={{ mb: 2 }}>
          Failed to load fee information: {errorMessage}
        </MuiAlert>
      </Box>
    );
  }

  if (!studentData) {
    return (
      <Alert variant="destructive">
        <ErrorIcon sx={{ height: 16, width: 16 }} />
        <AlertDescription>Student profile not found</AlertDescription>
      </Alert>
    );
  }

  const totalOwed = invoices?.reduce(
    (sum, inv) => sum + (Number(inv.total_amount) - Number(inv.paid_amount || 0)),
    0
  ) || 0;

  const totalPaid = invoices?.reduce(
    (sum, inv) => sum + Number(inv.paid_amount || 0),
    0
  ) || 0;

  return (
    <Box sx={{ px: { xs: 3, sm: 2 }, py: { xs: 5, sm: 4 }, display: 'flex', flexDirection: 'column', gap: { xs: 4, sm: 3 }, maxWidth: 'lg', mx: 'auto' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700 }}>My Fees</Box>
          <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary', mt: { sm: 1 } }}>View your fee statements and payments</Box>
        </div>
      </Box>

      {/* Stats Overview */}
      <Box sx={{ display: 'grid', gap: { xs: 3, sm: 2 }, gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: { sm: 1 } }}>
            <CardTitle sx={{ fontSize: { sm: '0.875rem' }, fontWeight: 500 }}>Total Paid</CardTitle>
            <AttachMoneyIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, color: 'success.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: { xs: '2.25rem', sm: '1.5rem' }, fontWeight: 700, color: 'success.main' }}>
              {formatCurrency(totalPaid, "KES")}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: { sm: 1 } }}>
            <CardTitle sx={{ fontSize: { sm: '0.875rem' }, fontWeight: 500 }}>Balance</CardTitle>
            <ErrorIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, color: 'warning.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: { xs: '2.25rem', sm: '1.5rem' }, fontWeight: 700, color: 'warning.main' }}>
              {formatCurrency(totalOwed, "KES")}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: { sm: 1 } }}>
            <CardTitle sx={{ fontSize: { sm: '0.875rem' }, fontWeight: 500 }}>Total Invoices</CardTitle>
            <ReceiptIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: { xs: '2.25rem', sm: '1.5rem' }, fontWeight: 700 }}>{invoices?.length || 0}</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Invoices List */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ fontSize: { sm: '1.25rem' } }}>Fee Statements</CardTitle>
          <CardDescription sx={{ fontSize: { sm: '1rem' } }}>Your invoices and payment history</CardDescription>
        </CardHeader>
        <CardContent>
          {!invoices || invoices.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: { xs: 8, sm: 6 }, fontSize: { xs: '1.25rem', sm: '1rem' }, color: 'text.secondary' }}>
              No invoices found
            </Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 3, sm: 2 } }}>
              {invoices.map((invoice) => {
                const balance = Number(invoice.total_amount) - Number(invoice.paid_amount || 0);
                return (
                  <Box
                    key={invoice.id} sx={{ border: 1, borderColor: 'divider', borderRadius: '8px', p: { xs: 3, sm: 2 }, display: 'flex', flexDirection: 'column', gap: { xs: 2.5, sm: 1.5 } }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: { xs: 2, sm: 1 } }}>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Box component="h3" sx={{ fontSize: { sm: '1rem' }, fontWeight: 600 }}>{invoice.invoice_number}</Box>
                        <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary', mt: 0.5 }}>
                          {invoice.terms?.name} • Due: {formatDbDate(invoice.due_date, "PP")}
                        </Box>
                      </Box>
                      <Badge variant={invoice.status === "paid" ? "default" : "secondary"} sx={{ flexShrink: 0 }}>
                        {invoice.status}
                      </Badge>
                    </Box>

                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: { xs: 3, sm: 2 }, fontSize: { xs: '1rem', sm: '0.875rem' } }}>
                      <div>
                        <Box component="p" sx={{ color: 'text.secondary' }}>Total Amount</Box>
                        <Box component="p" sx={{ fontSize: { sm: '1rem' }, fontWeight: 600, mt: 0.5 }}>
                          {formatCurrency(Number(invoice.total_amount), "KES")}
                        </Box>
                      </div>
                      <div>
                        <Box component="p" sx={{ color: 'text.secondary' }}>Paid</Box>
                        <Box component="p" sx={{ fontSize: { sm: '1rem' }, fontWeight: 600, color: 'success.main', mt: 0.5 }}>
                          {formatCurrency(Number(invoice.paid_amount || 0), "KES")}
                        </Box>
                      </div>
                      <div>
                        <Box component="p" sx={{ color: 'text.secondary' }}>Balance</Box>
                        <Box component="p" sx={{ fontSize: { sm: '1rem' }, fontWeight: 600, color: 'warning.main', mt: 0.5 }}>
                          {formatCurrency(balance, "KES")}
                        </Box>
                      </div>
                    </Box>

                    {/* Invoice Items */}
                    <Box sx={{ borderTop: 1, borderColor: 'divider', pt: { xs: 2.5, sm: 1.5 }, display: 'flex', flexDirection: 'column', gap: { xs: 1.5, sm: 1 } }}>
                      <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, fontWeight: 500 }}>Items:</Box>
                      {invoice.invoice_items?.map((item, idx) => (
                        <Box key={idx} sx={{ display: 'flex', justifyContent: 'space-between', fontSize: { xs: '1rem', sm: '0.875rem' } }}>
                          <Box component="span" sx={{ color: 'text.secondary' }}>{item.description}</Box>
                          <span>{formatCurrency(Number(item.amount), "KES")}</span>
                        </Box>
                      ))}
                    </Box>

                    {/* Payment History */}
                    {invoice.payments && invoice.payments.length > 0 && (
                      <Box sx={{ borderTop: 1, borderColor: 'divider', pt: { xs: 2.5, sm: 1.5 }, display: 'flex', flexDirection: 'column', gap: { xs: 1.5, sm: 1 } }}>
                        <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 1 }}>
                          <CreditCardIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
                          Payment History:
                        </Box>
                        {invoice.payments.map((payment) => (
                          <Box key={payment.id} sx={{ display: 'flex', justifyContent: 'space-between', fontSize: { xs: '1rem', sm: '0.875rem' } }}>
                            <div>
                              <Box component="span" sx={{ color: 'text.secondary' }}>
                                {new Date(payment.paid_at).toLocaleDateString()} • {payment.method}
                              </Box>
                              <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: 'text.secondary', mt: 0.5 }}>
                                Ref: {payment.payment_reference}
                              </Box>
                            </div>
                            <Box component="span" sx={{ fontWeight: 500, color: 'success.main' }}>
                              {formatCurrency(Number(payment.amount), "KES")}
                            </Box>
                          </Box>
                        ))}
                      </Box>
                    )}

                    {/* Payment Actions */}
                    {balance > 0 && (
                      <Box sx={{ borderTop: 1, borderColor: 'divider', pt: { xs: 2.5, sm: 1.5 } }}>
                        <Button
                          sx={{ width: '100%', minHeight: { sm: '44px' } }}
                          onClick={() => {
                            setSelectedInvoice(invoice);
                            setMpesaDialogOpen(true);
                          }}
                        >
                          <SmartphoneIcon sx={{ mr: { sm: 1 }, height: { sm: 16 }, width: { sm: 16 } }} />
                          Pay with M-Pesa
                        </Button>
                      </Box>
                    )}
                  </Box>
                );
              })}
            </Box>
          )}
        </CardContent>
      </Card>

      {/* M-Pesa Payment Dialog */}
      {selectedInvoice && (
        <MpesaPaymentDialog
          open={mpesaDialogOpen}
          onOpenChange={setMpesaDialogOpen}
          invoice={selectedInvoice}
          balance={Number(selectedInvoice.total_amount) - Number(selectedInvoice.paid_amount || 0)}
        />
      )}
    </Box>
  );
}
