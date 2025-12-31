/**
 * Payment Plan Form Component
 * Create installment payment plans for students
 */

import React, { useState } from "react";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CircularProgress from "@mui/material/CircularProgress";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePaymentPlans } from "@/hooks/usePaymentPlans";

const paymentPlanSchema = z.object({
  student_id: z.string().uuid(),
  invoice_id: z.string().uuid().optional(),
  total_amount: z.number().positive(),
  frequency: z.enum(['weekly', 'biweekly', 'monthly']),
  num_installments: z.number().int().positive().max(24),
  start_date: z.string(),
});

type PaymentPlanFormData = z.infer<typeof paymentPlanSchema>;

interface PaymentPlanFormProps {
  studentId: string;
  invoiceId?: string;
  totalAmount?: number;
  onSuccess?: () => void;
}

export function PaymentPlanForm({ studentId, invoiceId, totalAmount, onSuccess }: PaymentPlanFormProps) {
  const { createPlan, isCreating } = usePaymentPlans();
  const [calculatedInstallment, setCalculatedInstallment] = useState<number>(0);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<PaymentPlanFormData>({
    resolver: zodResolver(paymentPlanSchema),
    defaultValues: {
      student_id: studentId,
      invoice_id: invoiceId,
      total_amount: totalAmount || 0,
      frequency: 'monthly',
      num_installments: 3,
      start_date: new Date().toISOString().split('T')[0],
    },
  });

  const watchedTotal = watch('total_amount');
  const watchedInstallments = watch('num_installments');

  // Calculate installment amount
  React.useEffect(() => {
    if (watchedTotal && watchedInstallments) {
      setCalculatedInstallment(Number((watchedTotal / watchedInstallments).toFixed(2)));
    }
  }, [watchedTotal, watchedInstallments]);

  const onSubmit = (data: PaymentPlanFormData) => {
    createPlan({
      ...data,
      invoice_id: data.invoice_id ?? null,
      installment_amount: calculatedInstallment,
    }, {
      onSuccess: () => {
        onSuccess?.();
      },
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarTodayIcon className="h-5 w-5" />
          Create Payment Plan
        </CardTitle>
        <CardDescription>
          Set up an installment schedule for this student's fees
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="total_amount">Total Amount</Label>
            <div className="relative">
              <AttachMoneyIcon className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                id="total_amount"
                type="number"
                step="0.01"
                className="pl-9"
                {...register('total_amount', { valueAsNumber: true })}
              />
            </div>
            {errors.total_amount && (
              <p className="text-sm text-destructive">{errors.total_amount.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="frequency">Payment Frequency</Label>
            <Select
              onValueChange={(value) => setValue('frequency', value as 'weekly' | 'biweekly' | 'monthly')}
              defaultValue="monthly"
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="weekly">Weekly</SelectItem>
                <SelectItem value="biweekly">Bi-weekly (Every 2 weeks)</SelectItem>
                <SelectItem value="monthly">Monthly</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="num_installments">Number of Installments</Label>
            <Input
              id="num_installments"
              type="number"
              min="2"
              max="24"
              {...register('num_installments', { valueAsNumber: true })}
            />
            {errors.num_installments && (
              <p className="text-sm text-destructive">{errors.num_installments.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="start_date">Start Date</Label>
            <Input
              id="start_date"
              type="date"
              {...register('start_date')}
            />
            {errors.start_date && (
              <p className="text-sm text-destructive">{errors.start_date.message}</p>
            )}
          </div>

          {calculatedInstallment > 0 && (
            <div className="p-4 bg-muted rounded-lg">
              <p className="text-sm font-medium">Installment Amount</p>
              <p className="text-2xl font-bold text-primary">
                {calculatedInstallment.toLocaleString('en-US', {
                  style: 'currency',
                  currency: 'KES',
                })}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                per payment
              </p>
            </div>
          )}

          <Button type="submit" disabled={isCreating} className="w-full">
            {isCreating && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
            Create Payment Plan
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
