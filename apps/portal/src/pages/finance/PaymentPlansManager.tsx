/**
 * Payment Plans Manager
 * View and manage installment payment plans
 */

import PaymentIcon from "@mui/icons-material/Payment";
import { ErrorState } from "@/components/shared/ErrorState";
import ScheduleIcon from "@mui/icons-material/Schedule";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import WarningIcon from "@mui/icons-material/Warning";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { usePaymentPlans } from "@/hooks/usePaymentPlans";
import { formatCalendarDate } from "@/lib/calendar-date";
import { formatStoredFeeMoney } from "@/lib/fee-currency";

import Box from "@mui/material/Box";

// Matches GET /finance/payment-plans/detailed. The summary endpoint omits its
// installment rows, which cannot support truthful paid-progress reporting.
interface PaymentPlan {
  id: string;
  total_amount: string;
  currency: string;
  status: string;
  student?: { first_name: string; last_name: string; admission_number: string };
  installments: Array<{ due_date: string; amount: string; status: string }>;
}

export default function PaymentPlansManager() {

  const { plans, isLoading, error } = usePaymentPlans();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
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
  const typedPlans = (plans || []) as PaymentPlan[];
  const active = typedPlans.filter(p => p.status === "active");
  const completed = typedPlans.filter(p => p.status === "completed");
  const defaulted = typedPlans.filter(p => p.status === "defaulted");

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { active: "secondary", completed: "success", defaulted: "destructive", cancelled: "outline" };
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Payment Plans" description="View and manage installment payment plans" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Plans</CardTitle>
            <PaymentIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedPlans.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <ScheduleIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{active.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Completed</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{completed.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Defaulted</CardTitle>
            <WarningIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{defaulted.length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Payment Plans</CardTitle><CardDescription>{typedPlans.length} plans</CardDescription></CardHeader>
        <CardContent>
          {typedPlans.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Start Date</TableHead><TableHead>Student</TableHead><TableHead>Total</TableHead><TableHead>Installment</TableHead><TableHead sx={{ textAlign: 'center' }}>Progress</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedPlans.slice(0, 20).map((p) => {
                  const schedule = p.installments ?? [];
                  const total = schedule.length;
                  const paid = schedule.filter((s) => s.status === "paid").length;
                  const progress = total > 0 ? (paid / total) * 100 : 0;
                  const installmentAmount = schedule[0]?.amount ?? "0.00";
                  const startDate = schedule[0]?.due_date;
                  return (
                    <TableRow key={p.id}>
                      {/* payment_installments.due_date is @db.Date: render the
                          calendar day, never a UTC instant. */}
                      <TableCell>{formatCalendarDate(startDate) ?? "-"}</TableCell>
                      <TableCell>{p.student ? `${p.student.first_name} ${p.student.last_name}` : "-"}</TableCell>
                      {/* INV-MONEY-001: installments inherit their parent
                          payment_plans.currency; neither amount is unitless. */}
                      <TableCell sx={{ fontWeight: 500 }}>{formatStoredFeeMoney(p.total_amount, p.currency)}</TableCell>
                      <TableCell>{formatStoredFeeMoney(installmentAmount, p.currency)}</TableCell>
                      <TableCell sx={{ textAlign: 'center' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Progress value={progress} sx={{ height: 8, width: 80 }} />
                          <Box component="span" sx={{ fontSize: '0.75rem' }}>{paid}/{total}</Box>
                        </Box>
                      </TableCell>
                      <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[p.status] || "outline"}>{p.status}</Badge></TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><PaymentIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No payment plans</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
