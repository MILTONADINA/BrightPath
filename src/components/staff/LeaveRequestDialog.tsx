import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useCreateLeaveRequest, type CreateLeaveRequestInput } from '@/hooks/use-leave';

const leaveSchema = z.object({
    staff_id: z.string().uuid(),
    leave_type: z.enum(['annual', 'sick', 'maternity', 'paternity', 'bereavement', 'study', 'unpaid', 'other']),
    start_date: z.string().min(1, 'Start date is required'),
    end_date: z.string().min(1, 'End date is required'),
    days_requested: z.number().min(1, 'Must request at least 1 day'),
    reason: z.string().min(10, 'Reason must be at least 10 characters'),
    attachment_url: z.string().url().optional().or(z.literal('')),
});

type LeaveFormData = z.infer<typeof leaveSchema>;

interface LeaveRequestDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    staffId: string;
}

export function LeaveRequestDialog({ open, onOpenChange, staffId }: LeaveRequestDialogProps) {
    const createRequest = useCreateLeaveRequest();

    const form = useForm<LeaveFormData>({
        resolver: zodResolver(leaveSchema),
        defaultValues: {
            staff_id: staffId,
            days_requested: 1,
        },
    });

    // Auto-calculate days when dates change
    const watchedStartDate = form.watch('start_date');
    const watchedEndDate = form.watch('end_date');
    
    React.useEffect(() => {
        if (watchedStartDate && watchedEndDate) {
            const start = new Date(watchedStartDate);
            const end = new Date(watchedEndDate);
            const diffTime = Math.abs(end.getTime() - start.getTime());
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
            form.setValue('days_requested', diffDays);
        }
    }, [watchedStartDate, watchedEndDate, form]);

    const onSubmit = async (data: LeaveFormData) => {
        try {
            await createRequest.mutateAsync(data as CreateLeaveRequestInput);
            onOpenChange(false);
            form.reset({ staff_id: staffId });
        } catch (error) {
            // Error handled in hook
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle>Request Leave</DialogTitle>
                </DialogHeader>

                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="leave_type">Leave Type *</Label>
                        <Select
                            value={form.watch('leave_type')}
                            onValueChange={(value) => form.setValue('leave_type', value as LeaveFormData['leave_type'])}
                        >
                            <SelectTrigger>
                                <SelectValue placeholder="Select leave type" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="annual">Annual Leave</SelectItem>
                                <SelectItem value="sick">Sick Leave</SelectItem>
                                <SelectItem value="maternity">Maternity Leave</SelectItem>
                                <SelectItem value="paternity">Paternity Leave</SelectItem>
                                <SelectItem value="bereavement">Bereavement Leave</SelectItem>
                                <SelectItem value="study">Study Leave</SelectItem>
                                <SelectItem value="unpaid">Unpaid Leave</SelectItem>
                                <SelectItem value="other">Other</SelectItem>
                            </SelectContent>
                        </Select>
                        {form.formState.errors.leave_type && (
                            <p className="text-sm text-red-600">{form.formState.errors.leave_type.message}</p>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="start_date">Start Date *</Label>
                            <Input
                                id="start_date"
                                type="date"
                                {...form.register('start_date')}
                            />
                            {form.formState.errors.start_date && (
                                <p className="text-sm text-red-600">{form.formState.errors.start_date.message}</p>
                            )}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="end_date">End Date *</Label>
                            <Input
                                id="end_date"
                                type="date"
                                {...form.register('end_date')}
                            />
                            {form.formState.errors.end_date && (
                                <p className="text-sm text-red-600">{form.formState.errors.end_date.message}</p>
                            )}
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="days_requested">Days Requested</Label>
                        <Input
                            id="days_requested"
                            type="number"
                            {...form.register('days_requested', { valueAsNumber: true })}
                            readOnly
                            className="bg-gray-50"
                        />
                        <p className="text-xs text-gray-500">Automatically calculated from dates</p>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="reason">Reason *</Label>
                        <Textarea
                            id="reason"
                            {...form.register('reason')}
                            placeholder="Provide detailed reason for leave request..."
                            rows={4}
                        />
                        {form.formState.errors.reason && (
                            <p className="text-sm text-red-600">{form.formState.errors.reason.message}</p>
                        )}
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="attachment_url">Attachment URL (if applicable)</Label>
                        <Input
                            id="attachment_url"
                            {...form.register('attachment_url')}
                            placeholder="https://..."
                        />
                        <p className="text-xs text-gray-500">Medical certificate, invitation letter, etc.</p>
                    </div>

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={createRequest.isPending}>
                            {createRequest.isPending ? 'Submitting...' : 'Submit Request'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
