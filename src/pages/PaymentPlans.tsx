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
    <div className="container mx-auto px-6 sm:px-4 py-10 sm:py-8 max-w-7xl">
      <div className="mb-8 sm:mb-6">
        <h1 className="text-5xl sm:text-3xl font-bold">Payment Plans</h1>
        <p className="text-xl sm:text-base text-muted-foreground mt-3 sm:mt-2">
          Manage student installment payment schedules
        </p>
      </div>

      <div className="grid gap-6 sm:gap-4 lg:grid-cols-3">
        {/* Summary Cards */}
        <Card>
          <CardHeader className="pb-4 sm:pb-3">
            <CardDescription>Active Plans</CardDescription>
            <CardTitle className="text-5xl sm:text-3xl">
              {plans.filter(p => p.status === 'active').length}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3 sm:gap-2 text-lg sm:text-sm text-muted-foreground">
              <TrendingUpIcon className="h-6 w-6 sm:h-4 sm:w-4" />
              <span>In progress</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-4 sm:pb-3">
            <CardDescription>Completed Plans</CardDescription>
            <CardTitle className="text-5xl sm:text-3xl">
              {plans.filter(p => p.status === 'completed').length}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3 sm:gap-2 text-lg sm:text-sm text-muted-foreground">
              <CheckCircleIcon className="h-6 w-6 sm:h-4 sm:w-4" />
              <span>Fully paid</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-4 sm:pb-3">
            <CardDescription>Total Amount</CardDescription>
            <CardTitle className="text-5xl sm:text-3xl">
              {formatCurrency(
                plans.reduce((sum, p) => sum + Number(p.total_amount), 0)
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3 sm:gap-2 text-lg sm:text-sm text-muted-foreground">
              <AttachMoneyIcon className="h-6 w-6 sm:h-4 sm:w-4" />
              <span>All plans</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Payment Plans List */}
      <div className="mt-10 sm:mt-8 space-y-6 sm:space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-4xl sm:text-2xl font-semibold">All Payment Plans</h2>
        </div>

        {isLoading ? (
          <div className="text-center py-16 sm:py-12 text-xl sm:text-base text-muted-foreground">Loading...</div>
        ) : plans.length === 0 ? (
          <Card>
            <CardContent>
              <EmptyState
                icon={<CalendarTodayIcon className="h-16 w-16 text-muted-foreground" />}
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
          <div className="grid gap-6 sm:gap-4">
            {plans.map((plan) => (
              <Card key={plan.id}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-4 sm:gap-2">
                    <div className="flex-1 min-w-0">
                      <CardTitle className="text-xl sm:text-lg">
                        Payment Plan #{plan.id.slice(0, 8)}
                      </CardTitle>
                      <CardDescription className="mt-2 sm:mt-1 text-base sm:text-sm">
                        {plan.frequency} payments • {plan.num_installments} installments
                      </CardDescription>
                    </div>
                    <Badge variant={getStatusColor(plan.status)} className="shrink-0">
                      {plan.status}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-6 sm:space-y-4">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-6 sm:gap-4">
                    <div>
                      <p className="text-base sm:text-sm text-muted-foreground">Total Amount</p>
                      <p className="text-2xl sm:text-lg font-semibold">
                        {formatCurrency(Number(plan.total_amount))}
                      </p>
                    </div>
                    <div>
                      <p className="text-base sm:text-sm text-muted-foreground">Per Installment</p>
                      <p className="text-2xl sm:text-lg font-semibold">
                        {formatCurrency(Number(plan.installment_amount))}
                      </p>
                    </div>
                    <div>
                      <p className="text-base sm:text-sm text-muted-foreground">Paid</p>
                      <p className="text-2xl sm:text-lg font-semibold">
                        {plan.installments_paid} / {plan.num_installments}
                      </p>
                    </div>
                    <div>
                      <p className="text-base sm:text-sm text-muted-foreground">Start Date</p>
                      <p className="text-2xl sm:text-lg font-semibold">
                        {new Date(plan.start_date).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3 sm:space-y-2">
                    <div className="flex justify-between text-base sm:text-sm">
                      <span className="text-muted-foreground">Progress</span>
                      <span className="font-medium">{calculateProgress(plan).toFixed(0)}%</span>
                    </div>
                    <Progress value={calculateProgress(plan)} className="h-3 sm:h-2" />
                  </div>

                  {plan.status === 'active' && (
                    <Button variant="outline" size="sm" className="w-full touch-manipulation min-h-[56px] sm:min-h-[44px]">
                      Record Payment
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
