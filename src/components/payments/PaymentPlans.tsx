import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar as CalendarIcon, Plus } from 'lucide-react';
import { format } from 'date-fns';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const paymentPlanSchema = z.object({
    student_id: z.string().uuid(),
    total_amount: z.number().positive(),
    installments_count: z.number().int().min(2).max(12),
    frequency: z.enum(['weekly', 'biweekly', 'monthly', 'termly', 'quarterly']),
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

    const installmentAmount = totalAmount && installmentsCount
        ? (totalAmount / installmentsCount).toFixed(2)
        : '0.00';

    const onSubmit = async (data: PaymentPlanForm) => {
        setIsCreating(true);
        try {
            const { data: planId, error } = await supabase.rpc('create_payment_plan_with_installments', {
                p_student_id: data.student_id,
                p_total_amount: data.total_amount,
                p_installments_count: data.installments_count,
                p_frequency: data.frequency,
                p_start_date: format(data.start_date, 'yyyy-MM-dd'),
                p_currency: data.currency,
            });

            if (error) throw error;

            toast({
                title: 'Payment plan created',
                description: `Successfully created payment plan with ${data.installments_count} installments.`,
            });

            // Refresh plans list
            window.location.reload();
        } catch (error) {
            console.error('Error creating payment plan:', error);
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
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-2">
                        {/* Total Amount */}
                        <div className="space-y-2">
                            <Label htmlFor="total_amount">Total Amount</Label>
                            <Input
                                id="total_amount"
                                type="number"
                                step="0.01"
                                placeholder="1000.00"
                                {...register('total_amount', { valueAsNumber: true })}
                            />
                            {errors.total_amount && (
                                <p className="text-sm text-destructive">{errors.total_amount.message}</p>
                            )}
                        </div>

                        {/* Currency */}
                        <div className="space-y-2">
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
                        </div>

                        {/* Number of Installments */}
                        <div className="space-y-2">
                            <Label htmlFor="installments_count">Number of Installments</Label>
                            <Input
                                id="installments_count"
                                type="number"
                                min="2"
                                max="12"
                                {...register('installments_count', { valueAsNumber: true })}
                            />
                            {errors.installments_count && (
                                <p className="text-sm text-destructive">{errors.installments_count.message}</p>
                            )}
                        </div>

                        {/* Frequency */}
                        <div className="space-y-2">
                            <Label htmlFor="frequency">Payment Frequency</Label>
                            <Select defaultValue="monthly" onValueChange={(value: 'weekly' | 'biweekly' | 'monthly' | 'termly' | 'quarterly') => setValue('frequency', value)}>
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="weekly">Weekly</SelectItem>
                                    <SelectItem value="biweekly">Bi-weekly</SelectItem>
                                    <SelectItem value="monthly">Monthly</SelectItem>
                                    <SelectItem value="termly">Termly (3 months)</SelectItem>
                                    <SelectItem value="quarterly">Quarterly</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Start Date */}
                        <div className="space-y-2">
                            <Label>Start Date</Label>
                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button
                                        variant="outline"
                                        className={cn(
                                            'w-full justify-start text-left font-normal',
                                            !startDate && 'text-muted-foreground'
                                        )}
                                    >
                                        <CalendarIcon className="mr-2 h-4 w-4" />
                                        {startDate ? format(startDate, 'PPP') : 'Pick a date'}
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0">
                                    <Calendar
                                        mode="single"
                                        selected={startDate}
                                        onSelect={(date) => setValue('start_date', date!)}
                                        initialFocus
                                    />
                                </PopoverContent>
                            </Popover>
                            {errors.start_date && (
                                <p className="text-sm text-destructive">{errors.start_date.message}</p>
                            )}
                        </div>

                        {/* Installment Amount (calculated) */}
                        <div className="space-y-2">
                            <Label>Installment Amount</Label>
                            <div className="text-2xl font-bold text-primary">
                                {watch('currency') || 'USD'} {installmentAmount}
                            </div>
                            <p className="text-sm text-muted-foreground">Per installment</p>
                        </div>
                    </div>

                    <Button type="submit" disabled={isCreating} className="w-full">
                        <Plus className="mr-2 h-4 w-4" />
                        {isCreating ? 'Creating...' : 'Create Payment Plan'}
                    </Button>
                </form>
            </CardContent>
        </Card>
    );
}
