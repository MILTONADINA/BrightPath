import React from 'react';
import Box from "@mui/material/Box";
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
import { useCreateLeaveRequest, type CreateLeaveRequestInput } from '@/hooks/useLeave';

const leaveSchema = z.object({
    staff_id: z.string().uuid(),
    leave_type: z.enum(['annual', 'sick', 'maternity', 'paternity', 'bereavement', 'study', 'unpaid', 'other']),
    start_date: z.string().min(1, 'Start date is required'),
    end_date: z.string().min(1, 'End date is required'),
    // R38-05: wire field is `total_days` to match the backend DTO whitelist.
    total_days: z.number().min(1, 'Must request at least 1 day'),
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
            total_days: 1,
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
            form.setValue('total_days', diffDays);
        }
    }, [watchedStartDate, watchedEndDate, form]);

    const onSubmit = async (data: LeaveFormData) => {
        try {
            // An untouched attachment field carries '' (zod allows the empty literal).
            // The backend marks attachment_url @IsOptional() @IsUrl(); @IsOptional()
            // only skips null/undefined, so '' would reach @IsUrl() and 400 every
            // no-attachment submission (the common case). Strip the blank to undefined
            // so the field is omitted and @IsOptional() correctly skips @IsUrl().
            const payload = {
                ...data,
                attachment_url: data.attachment_url || undefined,
            };
            await createRequest.mutateAsync(payload as CreateLeaveRequestInput);
            onOpenChange(false);
            form.reset({ staff_id: staffId });
        } catch {
            // Error handled in hook
        }
    };

    const submitForm = form.handleSubmit(onSubmit);
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent sx={{ maxWidth: 'md' }}>
                <DialogHeader>
                    <DialogTitle>Request Leave</DialogTitle>
                </DialogHeader>

                <Box component="form" onSubmit={(e) => { void submitForm(e); /* onSubmit catches its own errors */ }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
                            <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{form.formState.errors.leave_type.message}</Box>
                        )}
                    </Box>

                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label htmlFor="start_date">Start Date *</Label>
                            <Input
                                id="start_date"
                                type="date"
                                {...form.register('start_date')}
                            />
                            {form.formState.errors.start_date && (
                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{form.formState.errors.start_date.message}</Box>
                            )}
                        </Box>

                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label htmlFor="end_date">End Date *</Label>
                            <Input
                                id="end_date"
                                type="date"
                                {...form.register('end_date')}
                            />
                            {form.formState.errors.end_date && (
                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{form.formState.errors.end_date.message}</Box>
                            )}
                        </Box>
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label htmlFor="total_days">Days Requested</Label>
                        <Input
                            id="total_days"
                            type="number"
                            {...form.register('total_days', { valueAsNumber: true })}
                            readOnly
                            sx={{ bgcolor: 'grey.50' }}
                        />
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Automatically calculated from dates</Box>
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label htmlFor="reason">Reason *</Label>
                        <Textarea
                            id="reason"
                            {...form.register('reason')}
                            placeholder="Provide detailed reason for leave request..."
                            rows={4}
                        />
                        {form.formState.errors.reason && (
                            <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{form.formState.errors.reason.message}</Box>
                        )}
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label htmlFor="attachment_url">Attachment URL (if applicable)</Label>
                        <Input
                            id="attachment_url"
                            {...form.register('attachment_url')}
                            placeholder="https://..."
                        />
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Medical certificate, invitation letter, etc.</Box>
                    </Box>

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={createRequest.isPending}>
                            {createRequest.isPending ? 'Submitting...' : 'Submit Request'}
                        </Button>
                    </DialogFooter>
                </Box>
            </DialogContent>
        </Dialog>
    );
}
