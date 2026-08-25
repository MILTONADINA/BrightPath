import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CreatePaymentPlanDialog } from "./PaymentPlanDialog";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchPaymentPlansWithDetails, recordInstallmentPayment } from "@/lib/api/financial";
import type { PaymentPlanWithDetails } from "@/lib/api/financial";
import { useAuth } from "@/contexts/AuthContext";
import { formatCurrency } from "@/lib/utils";
import { useToast } from "@/hooks/useToast";
import { Box } from "@mui/material";
import { dbDateLabel, formatDbDate } from "@/lib/db-calendar-date";
import { exactMoneyRatioPercent, sumExactMoney } from "@/lib/exact-money";

interface PaymentInstallment {
  id: string;
  amount: string;
  due_date: string;
  status: string;
  paid_date: string | null;
}

interface PaymentPlan {
  id: string;
  total_amount: string;
  status: string;
  student: {
    first_name: string;
    last_name: string;
    admission_number: string;
  };
  installments: PaymentInstallment[];
}

export function PaymentPlansTab() {
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const recordPayment = useMutation({
    mutationFn: ({ planId, installmentId }: { planId: string; installmentId: string }) =>
      recordInstallmentPayment(planId, installmentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payment-plans", profile?.tenant_id] });
      toast({ title: "Payment recorded", description: "The installment was marked as paid." });
    },
    onError: () => {
      toast({
        title: "Could not record payment",
        description: "Please try again.",
        variant: "destructive",
      });
    },
  });

  const { data: paymentPlans = [], isLoading } = useQuery({
    queryKey: ["payment-plans", profile?.tenant_id],
    queryFn: async (): Promise<PaymentPlan[]> => {
      if (!profile?.tenant_id) return [];

      const data = await fetchPaymentPlansWithDetails();

      return data.map((plan: PaymentPlanWithDetails) => ({
        ...plan,
        student: plan.student || { first_name: "Unknown", last_name: "Student", admission_number: "N/A" },
        installments: (plan.installments || []).sort((a, b) =>
          (dbDateLabel(a.due_date) ?? "").localeCompare(dbDateLabel(b.due_date) ?? "")
        )
      }));
    },
    enabled: !!profile?.tenant_id
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case "paid": return "default";
      case "pending": return "secondary";
      case "overdue": return "destructive";
      default: return "outline";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "paid": return <CheckCircleIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />;
      case "pending": return <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />;
      case "overdue": return <AccessTimeIcon sx={{ height: 16, width: 16, color: 'error.main' }} />;
      default: return null;
    }
  };

  const calculatePaidAmount = (installments: PaymentInstallment[]) => {
    return sumExactMoney(
      installments.filter((item) => item.status === "paid").map((item) => item.amount),
      "paid installment amount",
    );
  };

  if (isLoading) {
    return <Box sx={{ p: 4, textAlign: 'center' }}>Loading payment plans...</Box>;
  }

  return (
    <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 3 } }}>
      <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: 'space-between', gap: { md: 1.5 } }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Box component="h2" sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700 }}>Payment Plans</Box>
          <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: { md: 'text.secondary' }, mt: { sm: 0.5 } }}>
            Manage installment payment plans for students
          </Box>
        </Box>
        <Button onClick={() => setCreateDialogOpen(true)} sx={{ width: { sm: 'auto' }, minHeight: { md: '40px' }, fontSize: { md: '0.875rem' } }}>
          <AddIcon sx={{ height: { md: 16 }, width: { md: 16 }, mr: { sm: 1 } }} />
          Create Payment Plan
        </Button>
      </Box>

      {/* Summary Cards */}
      <Box sx={{ display: 'grid', gap: { md: 2 }, gridTemplateColumns: { sm: 'repeat(3, 1fr)' } }}>
        <Card>
          <CardContent sx={{ pt: { md: 3 }, p: { sm: 2.5 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: { sm: 1.5 } }}>
              <div>
                <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary' }}>Active Plans</Box>
                <Box component="p" sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700, mt: { sm: 0.5 } }}>
                  {paymentPlans.filter((p) => p.status === "active").length}
                </Box>
              </div>
              <CalendarTodayIcon sx={{ height: { md: 32 }, width: { md: 32 }, color: 'primary.main' }} />
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardContent sx={{ pt: { md: 3 }, p: { sm: 2.5 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: { sm: 1.5 } }}>
              <div>
                <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary' }}>Total Expected</Box>
                <Box component="p" sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700, mt: { sm: 0.5 } }}>
                  {formatCurrency(sumExactMoney(paymentPlans.map((plan) => plan.total_amount), "payment plan total"))}
                </Box>
              </div>
              <CreditCardIcon sx={{ height: { md: 32 }, width: { md: 32 }, color: 'success.main' }} />
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardContent sx={{ pt: { md: 3 }, p: { sm: 2.5 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: { sm: 1.5 } }}>
              <div>
                <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary' }}>Total Collected</Box>
                <Box component="p" sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700, mt: { sm: 0.5 } }}>
                  {formatCurrency(sumExactMoney(paymentPlans.map((plan) => calculatePaidAmount(plan.installments)), "collected installment amount"))}
                </Box>
              </div>
              <CheckCircleIcon sx={{ height: { md: 32 }, width: { md: 32 }, color: 'success.main' }} />
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Payment Plans List */}
      <Card>
        <CardHeader>
          <CardTitle>All Payment Plans</CardTitle>
          <CardDescription>View and manage student payment plans</CardDescription>
        </CardHeader>
        <CardContent>
          {paymentPlans.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No payment plans found</Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              {paymentPlans.map((plan) => {
                 const paidAmount = calculatePaidAmount(plan.installments);
                 const progress = Math.round(exactMoneyRatioPercent(paidAmount, plan.total_amount) ?? 0);
                 
                 return (
                  <Box key={plan.id} sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div>
                        <Box component="h3" sx={{ fontWeight: 600 }}>{plan.student.first_name} {plan.student.last_name}</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {plan.student.admission_number} • {plan.installments.length} installments
                        </Box>
                      </div>
                      <Box sx={{ textAlign: 'right' }}>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Progress</Box>
                        <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 700 }}>
                          {progress}%
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          {formatCurrency(paidAmount)} / {formatCurrency(plan.total_amount)}
                        </Box>
                      </Box>
                    </Box>

                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Installment</TableHead>
                          <TableHead>Amount</TableHead>
                          <TableHead>Due Date</TableHead>
                          <TableHead>Paid Date</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {plan.installments.map((installment, index) => (
                          <TableRow key={installment.id}>
                            <TableCell sx={{ fontWeight: 500 }}>Installment {index + 1}</TableCell>
                            <TableCell>{formatCurrency(installment.amount)}</TableCell>
                            <TableCell>{formatDbDate(installment.due_date, "PP")}</TableCell>
                            <TableCell>{formatDbDate(installment.paid_date, "PP", "-")}</TableCell>
                            <TableCell>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                {getStatusIcon(installment.status)}
                                <Badge variant={getStatusColor(installment.status)}>
                                  {installment.status}
                                </Badge>
                              </Box>
                            </TableCell>
                            <TableCell>
                              {installment.status === "pending" && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={recordPayment.isPending}
                                  onClick={() =>
                                    recordPayment.mutate({
                                      planId: plan.id,
                                      installmentId: installment.id,
                                    })
                                  }
                                >
                                  {recordPayment.isPending &&
                                  recordPayment.variables?.installmentId === installment.id
                                    ? "Recording…"
                                    : "Record Payment"}
                                </Button>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </Box>
                );
              })}
            </Box>
          )}
        </CardContent>
      </Card>

      <CreatePaymentPlanDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
      />
    </Box>
  );
}
