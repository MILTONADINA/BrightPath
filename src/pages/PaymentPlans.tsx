/**
 * Payment Plans Page
 * Manage installment payment plans
 */

import { useState } from "react";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { usePaymentPlans } from "@/hooks/usePaymentPlans";
import { PaymentPlanForm } from "@/components/finance/PaymentPlanForm";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/shared/EmptyState";
import Box from "@mui/material/Box";

export default function PaymentPlans() {
  const { plans, isLoading } = usePaymentPlans();
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'default';
      case 'completed':
        return 'secondary';
      case 'defaulted':
        return 'destructive';
      case 'cancelled':
        return 'outline';
      default:
        return 'default';
    }
  };

  const calculateProgress = (plan: unknown) => {
    return (plan.installments_paid / plan.num_installments) * 100;
  };

  return (
    <Box sx={{ px: { sm: 2 }, py: { sm: 4 } ,  maxWidth: '80rem', mx: 'auto', px: 3, py: 5 }}>
      <Box sx={{ mb: { sm: 3 } ,  mb: 4 }}>
        <Box component="h1" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700 }}>Payment Plans</Box>
        <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary', mt: { sm: 1 } }}>
          Manage student installment payment schedules
        </Box>
      </Box>

      <Box sx={{ gap: { sm: 2 }, gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 3 }}>
        {/* Summary Cards */}
        <Card>
          <CardHeader sx={{ pb: { sm: 1.5 } }}>
            <CardDescription>Active Plans</CardDescription>
            <CardTitle sx={{ fontSize: { sm: '1.875rem' } }}>
              {plans.filter(p => p.status === 'active').length}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ gap: { sm: 1 }, fontSize: { sm: '0.875rem' } ,  display: 'flex', alignItems: 'center', gap: 1.5, fontSize: '1.125rem', color: 'text.secondary' }}>
              <TrendingUpIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
              <span>In progress</span>
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ pb: { sm: 1.5 } }}>
            <CardDescription>Completed Plans</CardDescription>
            <CardTitle sx={{ fontSize: { sm: '1.875rem' } }}>
              {plans.filter(p => p.status === 'completed').length}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ gap: { sm: 1 }, fontSize: { sm: '0.875rem' } ,  display: 'flex', alignItems: 'center', gap: 1.5, fontSize: '1.125rem', color: 'text.secondary' }}>
              <CheckCircleIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
              <span>Fully paid</span>
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ pb: { sm: 1.5 } }}>
            <CardDescription>Total Amount</CardDescription>
            <CardTitle sx={{ fontSize: { sm: '1.875rem' } }}>
              {formatCurrency(
                plans.reduce((sum, p) => sum + Number(p.total_amount), 0)
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ gap: { sm: 1 }, fontSize: { sm: '0.875rem' } ,  display: 'flex', alignItems: 'center', gap: 1.5, fontSize: '1.125rem', color: 'text.secondary' }}>
              <AttachMoneyIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
              <span>All plans</span>
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Payment Plans List */}
      <Box sx={{ mt: { sm: 4 }, display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } ,  mt: 5, display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box component="h2" sx={{ fontSize: { sm: '1.5rem' }, fontWeight: 600 }}>All Payment Plans</Box>
        </Box>

        {isLoading ? (
          <Box sx={{ py: { sm: 6 }, fontSize: { sm: '1rem' } ,  textAlign: 'center', py: 8, fontSize: '1.25rem', color: 'text.secondary' }}>Loading...</Box>
        ) : plans.length === 0 ? (
          <Card>
            <CardContent>
              <EmptyState
                icon={<CalendarTodayIcon sx={{ height: 64, width: 64, color: 'text.secondary' }} />}
                title="No payment plans yet"
                description="Create installment plans to help families manage fees"
                action={{
                  label: "Create Payment Plan",
                  onClick: () => setSelectedStudentId("new"),
                }}
              />
            </CardContent>
          </Card>
        ) : (
          <Box sx={{ gap: { sm: 2 } ,  display: 'grid', gap: 3 }}>
            {plans.map((plan) => (
              <Card key={plan.id}>
                <CardHeader>
                  <Box sx={{ gap: { sm: 1 } ,  display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <CardTitle sx={{ fontSize: { sm: '1.125rem' } }}>
                        Payment Plan #{plan.id.slice(0, 8)}
                      </CardTitle>
                      <CardDescription sx={{ mt: { sm: 0.5 }, fontSize: { sm: '0.875rem' } }}>
                        {plan.frequency} payments • {plan.num_installments} installments
                      </CardDescription>
                    </Box>
                    <Badge variant={getStatusColor(plan.status)} sx={{ flexShrink: 0 }}>
                      {plan.status}
                    </Badge>
                  </Box>
                </CardHeader>
                <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
                  <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' }, gap: { sm: 2 } ,  display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 3 }}>
                    <div>
                      <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>Total Amount</Box>
                      <Box component="p" sx={{ fontSize: { sm: '1.125rem' }, fontWeight: 600 }}>
                        {formatCurrency(Number(plan.total_amount))}
                      </Box>
                    </div>
                    <div>
                      <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>Per Installment</Box>
                      <Box component="p" sx={{ fontSize: { sm: '1.125rem' }, fontWeight: 600 }}>
                        {formatCurrency(Number(plan.installment_amount))}
                      </Box>
                    </div>
                    <div>
                      <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>Paid</Box>
                      <Box component="p" sx={{ fontSize: { sm: '1.125rem' }, fontWeight: 600 }}>
                        {plan.installments_paid} / {plan.num_installments}
                      </Box>
                    </div>
                    <div>
                      <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>Start Date</Box>
                      <Box component="p" sx={{ fontSize: { sm: '1.125rem' }, fontWeight: 600 }}>
                        {new Date(plan.start_date).toLocaleDateString()}
                      </Box>
                    </div>
                  </Box>

                  <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } ,  display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                    <Box sx={{ fontSize: { sm: '0.875rem' } ,  display: 'flex', justifyContent: 'space-between', fontSize: '1rem' }}>
                      <Box component="span" sx={{ color: 'text.secondary' }}>Progress</Box>
                      <Box component="span" sx={{ fontWeight: 500 }}>{calculateProgress(plan).toFixed(0)}%</Box>
                    </Box>
                    <Progress value={calculateProgress(plan)} sx={{ height: { sm: 8 } }} />
                  </Box>

                  {plan.status === 'active' && (
                    <Button variant="outline" size="sm" sx={{ width: '100%', minHeight: { sm: '44px' } }}>
                      Record Payment
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </Box>
        )}
      </Box>
    </Box>
  );
}
