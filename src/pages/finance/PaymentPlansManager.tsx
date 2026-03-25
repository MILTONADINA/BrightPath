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
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface PaymentPlan { id: string; student_id: string; total_amount: number; installment_amount: number; frequency: string; num_installments: number; installments_paid: number; status: string; start_date: string }

export default function PaymentPlansManager() {
  const { t } = useTranslation('pages');
  const { plans, isLoading, error } = usePaymentPlans();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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

  const statusColors: Record<string, string> = { active: "bg-blue-100 text-blue-800", completed: "bg-green-100 text-green-800", defaulted: "bg-red-100 text-red-800", cancelled: "bg-gray-100 text-gray-800" };
  const freqLabels: Record<string, string> = { weekly: "Weekly", biweekly: "Bi-weekly", monthly: "Monthly" };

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
              <TableHeader><TableRow><TableHead>Start Date</TableHead><TableHead>Total</TableHead><TableHead>Installment</TableHead><TableHead>Frequency</TableHead><TableHead sx={{ textAlign: 'center' }}>Progress</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedPlans.slice(0, 20).map((p) => {
                  const progress = (p.installments_paid / p.num_installments) * 100;
                  return (
                    <TableRow key={p.id}>
                      <TableCell>{format(new Date(p.start_date), "MMM d, yyyy")}</TableCell>
                      <TableCell sx={{ fontWeight: 500 }}>{p.total_amount.toLocaleString()}</TableCell>
                      <TableCell>{p.installment_amount.toLocaleString()}</TableCell>
                      <TableCell>{freqLabels[p.frequency] || p.frequency}</TableCell>
                      <TableCell sx={{ textAlign: 'center' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Progress value={progress} sx={{ height: 8, width: 80 }} />
                          <Box component="span" sx={{ fontSize: '0.75rem' }}>{p.installments_paid}/{p.num_installments}</Box>
                        </Box>
                      </TableCell>
                      <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors[p.status] || ""}>{p.status}</Badge></TableCell>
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
