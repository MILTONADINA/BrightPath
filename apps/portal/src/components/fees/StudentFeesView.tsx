import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useAuth } from "@/contexts/AuthContext";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import ErrorIcon from "@mui/icons-material/Error";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import {
  fetchStudentIdByProfile,
  fetchStudentInvoices,
  fetchPaymentsForInvoices,
} from "@/lib/api/students";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { formatFeeAggregate, formatStoredFeeMoney, resolveFeeAggregateCurrency } from "@/lib/fee-currency";
import { formatDbDate } from "@/lib/db-calendar-date";
import { compareExactMoney, subtractExactMoney, sumExactMoney } from '@/lib/exact-money';

export function StudentFeesView() {
  const { profile } = useAuth();

  const { data: studentData, isLoading: studentLoading } = useQuery({
    queryKey: ["student-profile", profile?.id],
    queryFn: async () => {
      const data = await fetchStudentIdByProfile(profile!.id!);
      if (!data) throw new Error('Student record not found.');
      return data;
    },
    enabled: !!profile?.id,
  });

  const { data: invoices, isLoading: invoicesLoading } = useQuery({
    queryKey: ["student-invoices", studentData?.id],
    queryFn: () => fetchStudentInvoices(studentData!.id),
    enabled: !!studentData?.id,
  });

  const { data: payments, isLoading: paymentsLoading } = useQuery({
    queryKey: ["student-payments", studentData?.id],
    queryFn: async () => {
      if (!invoices) return [];
      const invoiceIds = invoices.map(inv => inv.id);
      if (invoiceIds.length === 0) return [];
      return fetchPaymentsForInvoices(invoiceIds);
    },
    enabled: !!invoices,
  });

  if (studentLoading || invoicesLoading || paymentsLoading) return <LoadingSpinner />;

  if (!studentData) {
    return (
      <Alert variant="destructive">
        <ErrorIcon sx={{ height: '1rem', width: '1rem' }} />
        <AlertDescription>Student profile not found</AlertDescription>
      </Alert>
    );
  }

  // INV-MONEY-001/002: invoice totals may only be added when every row names the same unit.
  const invoiceCurrency = resolveFeeAggregateCurrency(invoices ?? []);
  const canAggregate = invoiceCurrency.kind === "single" || invoiceCurrency.kind === "empty";
  const totalDue = canAggregate
    ? sumExactMoney(
        (invoices ?? []).map(
          (invoice) => subtractExactMoney(invoice.total_amount, invoice.paid_amount ?? '0') ?? '0',
        ),
        'student invoice balance',
      )
    : '0.00';
  const totalPaid = canAggregate
    ? sumExactMoney((invoices ?? []).map((invoice) => invoice.paid_amount ?? '0'), 'paid total')
    : '0.00';
  const pendingInvoices = invoices?.filter(inv => inv.status === 'pending').length || 0;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Stats Overview */}
      <Box sx={{ display: 'grid', gap: { xs: 3, sm: 2.5 }, gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' } }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: { md: 1 }, p: { md: 3 } }}>
            <CardTitle sx={{ fontSize: { md: '0.875rem' }, fontWeight: 500 }}>Total Due</CardTitle>
            <AttachMoneyIcon sx={{ height: { xs: '1.5rem', sm: '1.25rem' }, width: { xs: '1.5rem', sm: '1.25rem' }, color: 'error.main' }} />
          </CardHeader>
          <CardContent sx={{ p: { md: 3 }, pt: { md: 0 } }}>
            <Box sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem' }, fontWeight: 700, color: 'error.main' }}>
              {formatFeeAggregate(totalDue, invoiceCurrency)}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: { md: 1 }, p: { md: 3 } }}>
            <CardTitle sx={{ fontSize: { md: '0.875rem' }, fontWeight: 500 }}>Total Paid</CardTitle>
            <CreditCardIcon sx={{ height: { xs: '1.5rem', sm: '1.25rem' }, width: { xs: '1.5rem', sm: '1.25rem' }, color: 'success.main' }} />
          </CardHeader>
          <CardContent sx={{ p: { md: 3 }, pt: { md: 0 } }}>
            <Box sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem' }, fontWeight: 700, color: 'success.main' }}>
              {formatFeeAggregate(totalPaid, invoiceCurrency)}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: { md: 1 }, p: { md: 3 } }}>
            <CardTitle sx={{ fontSize: { md: '0.875rem' }, fontWeight: 500 }}>Pending Invoices</CardTitle>
            <AccessTimeIcon sx={{ height: { xs: '1.5rem', sm: '1.25rem' }, width: { xs: '1.5rem', sm: '1.25rem' }, color: 'warning.main' }} />
          </CardHeader>
          <CardContent sx={{ p: { md: 3 }, pt: { md: 0 } }}>
            <Box sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem' }, fontWeight: 700, color: 'warning.main' }}>
              {pendingInvoices}
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Invoices List */}
      <Card>
        <CardHeader sx={{ p: { md: 3 } }}>
          <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Fee Invoices</CardTitle>
          <CardDescription sx={{ fontSize: { md: '0.875rem' }, mt: { sm: 0.5 } }}>Your fee statements and payment history</CardDescription>
        </CardHeader>
        <CardContent sx={{ p: { md: 3 } }}>
          {!invoices || invoices.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: { xs: 6, sm: 5 }, color: 'text.secondary' }}>
              <Typography sx={{ fontSize: { xs: '1.25rem', sm: '1.125rem' } }}>No invoices found</Typography>
            </Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 2.5, sm: 2 } }}>
              {invoices.map((invoice) => {
                const balance = subtractExactMoney(invoice.total_amount, invoice.paid_amount ?? '0');
                return (
                  <Box key={invoice.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: 2, '&:hover': { bgcolor: 'action.hover' }, transition: 'all 0.2s' }}>
                    <Box sx={{ flex: 1 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                        <Typography sx={{ fontWeight: 600 }}>Invoice #{invoice.invoice_number}</Typography>
                        <Badge variant={invoice.status === 'paid' ? 'default' : 'destructive'}>{invoice.status}</Badge>
                      </Box>
                      <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        {invoice.terms?.name} - Due: {formatDbDate(invoice.due_date, "PP", "No due date")}
                      </Typography>
                      <Box sx={{ fontSize: '0.875rem', mt: 0.5 }}>Items: {invoice.invoice_items?.length || 0}</Box>
                    </Box>
                    <Box sx={{ textAlign: 'right' }}>
                      <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total</Box>
                      <Box sx={{ fontSize: '1.125rem', fontWeight: 700 }}>{formatStoredFeeMoney(invoice.total_amount, invoice.currency)}</Box>
                      {compareExactMoney(balance, '0') === 1 && (
                        <Box sx={{ mt: 1 }}>
                          <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Balance</Box>
                          <Box sx={{ fontSize: '1.125rem', fontWeight: 700, color: 'error.main' }}>{formatStoredFeeMoney(balance, invoice.currency)}</Box>
                        </Box>
                      )}
                    </Box>
                  </Box>
                );
              })}
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Recent Payments */}
      {payments && payments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Recent Payments</CardTitle>
            <CardDescription>Your payment transaction history</CardDescription>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {payments.slice(0, 5).map((payment) => (
                <Box key={payment.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}>
                  <Box>
                    {/* The by-invoices row carries payment_reference; the
                        summary-derived row coalesces it into reference_number. */}
                    <Typography sx={{ fontWeight: 500 }}>{payment.payment_reference ?? payment.reference_number}</Typography>
                    <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {payment.payment_method} - {formatDbDate(payment.payment_date, "PP", "No date")}
                    </Typography>
                  </Box>
                  <Box sx={{ textAlign: 'right' }}>
                    <Box sx={{ fontWeight: 700, color: 'success.main' }}>{formatStoredFeeMoney(payment.amount, payment.currency)}</Box>
                    <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>{payment.status}</Badge>
                  </Box>
                </Box>
              ))}
            </Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
