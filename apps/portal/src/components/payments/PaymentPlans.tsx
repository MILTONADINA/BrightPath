import { useState } from 'react';
import AddIcon from "@mui/icons-material/Add";
import CalendarIcon from "@mui/icons-material/CalendarToday";
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format } from 'date-fns';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { createPaymentPlan } from '@/lib/api/financial';
import { useToast } from '@/hooks/useToast';
import { Box } from "@mui/material";
import { prodConsole } from "@/lib/production-logger";
import {
    divideExactMoneyByInteger,
    isExactMoneyAtLeast,
    toExactMoneyString,
} from '@/lib/exact-money';

const paymentPlanSchema = z.object({
    student_id: z.string().uuid(),
    // INV-MONEY-002: CreatePaymentPlanDto.totalAmount is @IsExactMoney. Keep the
    // typed text as text — `valueAsNumber` used to coerce it to a float on the
    // way to a Decimal ledger column.
    total_amount: z
        .string()
        .refine((value) => isExactMoneyAtLeast(value, '0.01'), {
            message: 'Enter an amount above zero with at most 2 decimal places',
        }),
    installments_count: z.number().int().min(2).max(12),
    frequency: z.enum(['weekly', 'monthly', 'termly']),
    start_date: z.date(),
    currency: z.string().default('USD'),
});

type PaymentPlanForm = z.infer<typeof paymentPlanSchema>;

interface PaymentPlansProps {
    studentId?: string;
}

export function PaymentPlans({ studentId }: PaymentPlansProps) {
    const [isCreating, setIsCreating] = useState(false);
    const { toast } = useToast();

    const { register, handleSubmit, formState: { errors }, setValue, watch } = useForm<PaymentPlanForm>({
        resolver: zodResolver(paymentPlanSchema),
        defaultValues: {
            student_id: studentId || '',
            currency: 'USD',
            frequency: 'monthly',
            installments_count: 3,
        },
    });

    const startDate = watch('start_date');
    const totalAmount = watch('total_amount');
    const installmentsCount = watch('installments_count');

    // Display-only preview, divided and rounded in exact minor units. The wire
    // value remains the typed text and never crosses an IEEE-754 boundary.
    const installmentAmount = totalAmount && installmentsCount
        ? divideExactMoneyByInteger(totalAmount, installmentsCount) ?? 'Amount unavailable'
        : '0.00';

    const onSubmit = async (data: PaymentPlanForm) => {
        setIsCreating(true);
        try {
            await createPaymentPlan({
                studentId: data.student_id,
                totalAmount: toExactMoneyString(data.total_amount, 'totalAmount'),
                installmentsCount: data.installments_count,
                frequency: data.frequency,
                startDate: format(data.start_date, 'yyyy-MM-dd'),
                currency: data.currency,
            });

            toast({
                title: 'Payment plan created',
                description: `Successfully created payment plan with ${data.installments_count} installments.`,
            });

            // Refresh plans list
            window.location.reload();
        } catch (error) {
            prodConsole.error('Error creating payment plan:', error);
            toast({
                title: 'Error',
                description: 'Failed to create payment plan. Please try again.',
                variant: 'destructive',
            });
        } finally {
            setIsCreating(false);
        }
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle>Create Payment Plan</CardTitle>
                <CardDescription>Set up installment payments for student fees</CardDescription>
            </CardHeader>
            <CardContent>
                <Box component="form" onSubmit={(e) => { void handleSubmit(onSubmit)(e); }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
                        {/* Total Amount */}
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label htmlFor="total_amount">Total Amount</Label>
                            <Input
                                id="total_amount"
                                type="number"
                                step="0.01"
                                placeholder="1000.00"
                                {...register('total_amount')}
                            />
                            {errors.total_amount && (
                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.total_amount.message}</Box>
                            )}
                        </Box>

                        {/* Currency */}
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label htmlFor="currency">Currency</Label>
                            <Select defaultValue="USD" onValueChange={(value) => setValue('currency', value)}>
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="USD">USD $</SelectItem>
                                    <SelectItem value="KES">KES (Kenyan Shilling)</SelectItem>
                                    <SelectItem value="NGN">NGN (Nigerian Naira)</SelectItem>
                                    <SelectItem value="ZAR">ZAR (South African Rand)</SelectItem>
                                    <SelectItem value="GHS">GHS (Ghanaian Cedi)</SelectItem>
                                </SelectContent>
                            </Select>
                        </Box>

                        {/* Number of Installments */}
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label htmlFor="installments_count">Number of Installments</Label>
                            <Input
                                id="installments_count"
                                type="number"
                                min="2"
                                max="12"
                                {...register('installments_count', { valueAsNumber: true })}
                            />
                            {errors.installments_count && (
                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.installments_count.message}</Box>
                            )}
                        </Box>

                        {/* Frequency */}
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label htmlFor="frequency">Payment Frequency</Label>
                            <Select defaultValue="monthly" onValueChange={(value: 'weekly' | 'monthly' | 'termly') => setValue('frequency', value)}>
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="weekly">Weekly</SelectItem>
                                    <SelectItem value="monthly">Monthly</SelectItem>
                                    <SelectItem value="termly">Termly (3 months)</SelectItem>
                                </SelectContent>
                            </Select>
                        </Box>

                        {/* Start Date */}
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label>Start Date</Label>
                            <Popover>
                                <PopoverTrigger asChild>

                                    <Button
                                        variant="outline"
                                        sx={{
                                          width: '100%',
                                          justifyContent: 'flex-start',
                                          textAlign: 'left',
                                          fontWeight: 400,
                                          color: !startDate ? 'text.secondary' : 'text.primary',
                                        }}
                                    >
                                        <CalendarIcon sx={{ mr: 1, height: 16, width: 16 }} />
                                        {startDate ? format(startDate, 'PPP') : 'Pick a date'}
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent sx={{ width: 'auto', p: 0 }}>
                                    <Calendar
                                        mode="single"
                                        selected={startDate}
                                        onSelect={(date) => setValue('start_date', date!)}
                                        initialFocus
                                    />
                                </PopoverContent>
                            </Popover>
                            {errors.start_date && (
                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.start_date.message}</Box>
                            )}
                        </Box>

                        {/* Installment Amount (calculated) */}
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label>Installment Amount</Label>
                            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'primary.main' }}>
                                {watch('currency') || 'USD'} {installmentAmount}
                            </Box>
                            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Per installment</Box>
                        </Box>
                    </Box>

                    <Button type="submit" disabled={isCreating} sx={{ width: '100%' }}>
                        <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                        {isCreating ? 'Creating...' : 'Create Payment Plan'}
                    </Button>
                </Box>
            </CardContent>
        </Card>
    );
}
