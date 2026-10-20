/**
 * Sub-components for LeaveManagement page
 */

import { useState } from 'react';
import { onActivate } from "@/lib/a11y/activate";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    useCreateLeaveRequest,
    useApproveLeaveRequest,
    useRejectLeaveRequest,
} from '@/hooks/queries/useStaff';
import { toast } from 'sonner';
import { useLeaveIntent } from '@/hooks/useLeaveIntent';
import Box from "@mui/material/Box";
import { formatDbDate } from "@/lib/db-calendar-date";
import { leaveStatusLabel } from "@/pages/hr/leaveRequestDisplay";
import type { LeaveRequest as ApiLeaveRequest } from "@/lib/api/staff/leave";

// Mirrors the backend CreateLeaveRequestDto LeaveType enum
// (backend/src/staff/leave/dto/create-leave-request.dto.ts). Keep these literals
// in lockstep with the DTO — sending a value outside this set 400s.
export type LeaveRequest = ApiLeaveRequest;
export type LeaveType = LeaveRequest['leave_type'];

export function LeaveRequestsList({
    requests,
    showActions,
    onSelect
}: {
    requests: LeaveRequest[];
    showActions: boolean;
    onSelect?: (request: LeaveRequest) => void;
}) {
    const approveMutation = useApproveLeaveRequest();
    const rejectMutation = useRejectLeaveRequest();
    const [rejectReason, setRejectReason] = useState('');
    const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
    const [selectedRequest, setSelectedRequest] = useState<LeaveRequest | null>(null);

    const handleApprove = async (requestId: string) => {
        try {
            await approveMutation.mutateAsync(requestId);
            toast.success('Leave request approved');
        } catch {
            // useApproveLeaveRequest onError already shows the failure toast
        }
    };

    const handleReject = async () => {
        if (selectedRequest && rejectReason) {
            try {
                await rejectMutation.mutateAsync({
                    requestId: selectedRequest.id,
                    reason: rejectReason
                });
                toast.success('Leave request rejected');
                setRejectDialogOpen(false);
                setRejectReason('');
            } catch {
                // useRejectLeaveRequest onError already shows the failure toast
            }
        }
    };

    return (
        <>
            <Card>
                <CardContent sx={{ pt: 3 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                        {requests.length === 0 ? (
                            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                                No leave requests found
                            </Box>
                        ) : (
                            requests.map((request) => (
                                <Box
                                    key={request.id} sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', p: 2, borderRadius: '8px', border: 1, borderColor: 'divider' }}
                                    onClick={() => onSelect?.(request)} role="button" tabIndex={0} onKeyDown={onActivate(() => { onSelect?.(request) })}>
                                    <Box sx={{ flex: 1 }}>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                                            <Box component="h4" sx={{ fontWeight: 600 }}>
                                                {request.staff?.profiles?.full_name || request.staff?.staff_number || '—'}
                                            </Box>
                                            <Badge variant={
                                                request.status === 'approved' ? 'default' :
                                                    request.status === 'rejected' ? 'destructive' :
                                                        'secondary'
                                            }>
                                                {leaveStatusLabel(request.status)}
                                            </Badge>
                                            <Badge variant="outline">{request.leave_type}</Badge>
                                        </Box>
                                        <Box sx={{ fontSize: '0.875rem', color: 'text.secondary', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                <CalendarTodayIcon sx={{ height: 16, width: 16 }} />
                                                {formatDbDate(request.start_date, 'MMM dd, yyyy')} -
                                                {formatDbDate(request.end_date, 'MMM dd, yyyy')}
                                                {request.days_count != null && (
                                                    <Box component="span" sx={{ ml: 1 }}>({request.days_count} days)</Box>
                                                )}
                                            </Box>
                                            {(request.reason ?? request.reason_category) && (
                                                <div>{request.reason ?? request.reason_category}</div>
                                            )}
                                            {request.rejection_reason && (
                                                <Box sx={{ color: 'red.600' }}>
                                                    Rejection reason: {request.rejection_reason}
                                                </Box>
                                            )}
                                        </Box>
                                    </Box>
                                    {showActions && request.status === 'pending' && (
                                        <Box sx={{ display: 'flex', gap: 1 }}>
                                            <Button
                                                size="sm"
                                                variant="default"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    void handleApprove(request.id); // handleApprove catches its own errors
                                                }}
                                            >
                                                <CheckIcon sx={{ mr: 1, height: 16, width: 16 }} />
                                                Approve
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="destructive"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setSelectedRequest(request);
                                                    setRejectDialogOpen(true);
                                                }}
                                            >
                                                <CloseIcon sx={{ mr: 1, height: 16, width: 16 }} />
                                                Reject
                                            </Button>
                                        </Box>
                                    )}
                                </Box>
                            ))
                        )}
                    </Box>
                </CardContent>
            </Card>

            <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Reject Leave Request</DialogTitle>
                        <DialogDescription>Please provide a reason for rejection</DialogDescription>
                    </DialogHeader>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label>Rejection Reason *</Label>
                            <Textarea
                                value={rejectReason}
                                onChange={(e) => setRejectReason(e.target.value)}
                                placeholder="Explain why this request is being rejected"
                                rows={4}
                            />
                        </Box>
                    </Box>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setRejectDialogOpen(false)}>Cancel</Button>
                        <Button variant="destructive" onClick={() => { void handleReject(); /* handleReject catches its own errors */ }} disabled={!rejectReason}>
                            Reject Request
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

export function CreateLeaveRequestDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
    const [formData, setFormData] = useState({
        leave_type: 'annual' as LeaveType,
        start_date: '',
        end_date: '',
        reason: '',
    });

    const createMutation = useCreateLeaveRequest();
    const intents = useLeaveIntent();

    const handleSubmit = async () => {
      try {
        // staff_id is resolved server-side from the JWT (self-service create);
        // the client has no valid staff UUID to send. See createLeaveRequest.
        if (createMutation.isPending) return;
        const key = JSON.stringify(formData);
        await createMutation.mutateAsync({ ...formData, intent_id: intents.take(key) });
        intents.clear(key);
        toast.success('Leave request submitted successfully');
        onOpenChange(false);
        setFormData({ leave_type: 'annual', start_date: '', end_date: '', reason: '' });
      } catch {
        // useCreateLeaveRequest onError already toasts the failure; keep the dialog open
      }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Request Leave</DialogTitle>
                    <DialogDescription>Submit a new leave request for approval</DialogDescription>
                </DialogHeader>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Leave Type *</Label>
                        <Select value={formData.leave_type} onValueChange={(v) => setFormData({ ...formData, leave_type: v as LeaveType })}>
                            <SelectTrigger>
                                <SelectValue />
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
                    </Box>
                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label>Start Date *</Label>
                            <Input
                                type="date"
                                value={formData.start_date}
                                onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                            />
                        </Box>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label>End Date *</Label>
                            <Input
                                type="date"
                                value={formData.end_date}
                                onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                            />
                        </Box>
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Reason *</Label>
                        <Textarea
                            value={formData.reason}
                            onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                            placeholder="Please provide a detailed reason for your leave request"
                            rows={4}
                        />
                    </Box>
                </Box>
                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button
                        onClick={() => { void handleSubmit(); /* handleSubmit catches its own errors */ }}
                        disabled={createMutation.isPending || !formData.start_date || !formData.end_date || !formData.reason}
                    >
                        Submit Request
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
