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

interface PaymentPlan { id: string; student_id: string; total_amount: number; installment_amount: number; frequency: string; num_installments: number; installments_paid: number; status: string; start_date: string }

export default function PaymentPlansManager() {
  const { t } = useTranslation('pages');
  const { plans, isLoading, error } = usePaymentPlans();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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
    <div className="space-y-6">
      <PageHeader title="Payment Plans" description="View and manage installment payment plans" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Plans</CardTitle>
            <PaymentIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedPlans.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <ScheduleIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-blue-600">{active.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{completed.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Defaulted</CardTitle>
            <WarningIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{defaulted.length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Payment Plans</CardTitle><CardDescription>{typedPlans.length} plans</CardDescription></CardHeader>
        <CardContent>
          {typedPlans.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Start Date</TableHead><TableHead>Total</TableHead><TableHead>Installment</TableHead><TableHead>Frequency</TableHead><TableHead className="text-center">Progress</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedPlans.slice(0, 20).map((p) => {
                  const progress = (p.installments_paid / p.num_installments) * 100;
                  return (
                    <TableRow key={p.id}>
                      <TableCell>{format(new Date(p.start_date), "MMM d, yyyy")}</TableCell>
                      <TableCell className="font-medium">{p.total_amount.toLocaleString()}</TableCell>
                      <TableCell>{p.installment_amount.toLocaleString()}</TableCell>
                      <TableCell>{freqLabels[p.frequency] || p.frequency}</TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center gap-2">
                          <Progress value={progress} className="h-2 w-20" />
                          <span className="text-xs">{p.installments_paid}/{p.num_installments}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-center"><Badge className={statusColors[p.status] || ""}>{p.status}</Badge></TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><PaymentIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No payment plans</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
