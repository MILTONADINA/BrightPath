/**
 * Payment Plans Page
 * Manage installment payment plans
 */

import { useState } from "react";
import { usePaymentPlans } from "@/hooks/usePaymentPlans";
import { PaymentPlanForm } from "@/components/finance/PaymentPlanForm";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar, DollarSign, TrendingUp, CheckCircle2 } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { Progress } from "@/components/ui/progress";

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

  const calculateProgress = (plan: any) => {
    return (plan.installments_paid / plan.num_installments) * 100;
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Payment Plans</h1>
        <p className="text-muted-foreground mt-2">
          Manage student installment payment schedules
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Summary Cards */}
        <Card>
          <CardHeader className="pb-3">
            <CardDescription>Active Plans</CardDescription>
            <CardTitle className="text-3xl">
              {plans.filter(p => p.status === 'active').length}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <TrendingUp className="h-4 w-4" />
              <span>In progress</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardDescription>Completed Plans</CardDescription>
            <CardTitle className="text-3xl">
              {plans.filter(p => p.status === 'completed').length}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <CheckCircle2 className="h-4 w-4" />
              <span>Fully paid</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardDescription>Total Amount</CardDescription>
            <CardTitle className="text-3xl">
              {formatCurrency(
                plans.reduce((sum, p) => sum + Number(p.total_amount), 0)
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <DollarSign className="h-4 w-4" />
              <span>All plans</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Payment Plans List */}
      <div className="mt-8 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-semibold">All Payment Plans</h2>
        </div>

        {isLoading ? (
          <div className="text-center py-12 text-muted-foreground">Loading...</div>
        ) : plans.length === 0 ? (
          <Card>
            <CardContent className="text-center py-12">
              <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No payment plans yet</h3>
              <p className="text-muted-foreground">
                Create installment plans to help families manage fees
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {plans.map((plan) => (
              <Card key={plan.id}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-lg">
                        Payment Plan #{plan.id.slice(0, 8)}
                      </CardTitle>
                      <CardDescription className="mt-1">
                        {plan.frequency} payments • {plan.num_installments} installments
                      </CardDescription>
                    </div>
                    <Badge variant={getStatusColor(plan.status)}>
                      {plan.status}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div>
                      <p className="text-sm text-muted-foreground">Total Amount</p>
                      <p className="text-lg font-semibold">
                        {formatCurrency(Number(plan.total_amount))}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Per Installment</p>
                      <p className="text-lg font-semibold">
                        {formatCurrency(Number(plan.installment_amount))}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Paid</p>
                      <p className="text-lg font-semibold">
                        {plan.installments_paid} / {plan.num_installments}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Start Date</p>
                      <p className="text-lg font-semibold">
                        {new Date(plan.start_date).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Progress</span>
                      <span className="font-medium">{calculateProgress(plan).toFixed(0)}%</span>
                    </div>
                    <Progress value={calculateProgress(plan)} />
                  </div>

                  {plan.status === 'active' && (
                    <Button variant="outline" size="sm" className="w-full">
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
