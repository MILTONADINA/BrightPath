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
import { Box } from "@mui/material";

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
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
          Create Payment Plan
        </CardTitle>
        <CardDescription>
          Set up an installment schedule for this student's fees
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Box component="form" onSubmit={handleSubmit(onSubmit)} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="total_amount">Total Amount</Label>
            <Box sx={{ position: 'relative' }}>
              <AttachMoneyIcon sx={{ position: 'absolute', left: 12, top: 12, height: 16, width: 16, color: 'text.secondary' }} />
              <Input
                id="total_amount"
                type="number"
                step="0.01"
                sx={{ pl: 4.5 }}
                {...register('total_amount', { valueAsNumber: true })}
              />
            </Box>
            {errors.total_amount && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.total_amount.message}</Box>
            )}
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="num_installments">Number of Installments</Label>
            <Input
              id="num_installments"
              type="number"
              min="2"
              max="24"
              {...register('num_installments', { valueAsNumber: true })}
            />
            {errors.num_installments && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.num_installments.message}</Box>
            )}
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="start_date">Start Date</Label>
            <Input
              id="start_date"
              type="date"
              {...register('start_date')}
            />
            {errors.start_date && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.start_date.message}</Box>
            )}
          </Box>

          {calculatedInstallment > 0 && (
            <Box sx={{ p: 2, bgcolor: 'grey.100', borderRadius: 2 }}>
              <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Installment Amount</Box>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'primary.main' }}>
                {calculatedInstallment.toLocaleString('en-US', {
                  style: 'currency',
                  currency: 'KES',
                })}
              </Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                per payment
              </Box>
            </Box>
          )}

          <Button type="submit" disabled={isCreating} sx={{ width: '100%' }}>
            {isCreating && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
            Create Payment Plan
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}
