/**
 * Staff Leave Management Page
 * 
 * Complete leave request workflow and management
 */

import { useState } from 'react';
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
    useLeaveRequests,
    useCreateLeaveRequest,
    useApproveLeaveRequest,
    useRejectLeaveRequest,
    useStaffLeaveBalance,
} from '@/hooks/queries/useStaff';
import { useAuth } from '@/contexts/AuthContext';
import { format } from 'date-fns';
import { toast } from 'sonner';
import Box from "@mui/material/Box";

type LeaveType = 'annual' | 'sick' | 'maternity' | 'paternity' | 'unpaid' | 'compassionate' | 'study';

interface LeaveRequest {
    id: string;
    staff_id: string;
    leave_type: LeaveType;
    start_date: string;
    end_date: string;
    days_count?: number;
    reason?: string;
    status: 'pending' | 'approved' | 'rejected';
    rejection_reason?: string;
    staff?: { users?: { profiles?: { full_name?: string } } };
}

export function StaffLeaveManagementPage() {
    const [requestDialogOpen, setRequestDialogOpen] = useState(false);
    const [selectedRequest, setSelectedRequest] = useState<LeaveRequest | null>(null);
    const { user } = useAuth();

    const { data: allRequests } = useLeaveRequests({});
    const { data: myRequests } = useLeaveRequests({ staffId: user?.staff_id });
    const { data: leaveBalance } = useStaffLeaveBalance(user?.staff_id || '', new Date().getFullYear());

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, p: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                    <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Leave Management</Box>
                    <Box component="p" sx={{ color: 'text.secondary' }}>Manage staff leave requests and approvals</Box>
                </div>
                <Button onClick={() => setRequestDialogOpen(true)}>
                    <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    Request Leave
                </Button>
            </Box>

            {/* Leave Balance */}
            {leaveBalance && (
                <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gridTemplateColumns: 'repeat(1, minmax(0, 1fr))', gap: 2 }}>
                    <Card>
                        <CardHeader sx={{ pb: 1.5 }}>
                            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Annual Leave</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{leaveBalance.annual?.remaining || 0}</Box>
                            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                {leaveBalance.annual?.taken || 0} taken of 21 days
                            </Box>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader sx={{ pb: 1.5 }}>
                            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Sick Leave</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{leaveBalance.sick?.remaining || 0}</Box>
                            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                {leaveBalance.sick?.taken || 0} taken of 14 days
                            </Box>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader sx={{ pb: 1.5 }}>
                            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Maternity Leave</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{leaveBalance.maternity?.remaining || 0}</Box>
                            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                {leaveBalance.maternity?.taken || 0} taken of 90 days
                            </Box>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader sx={{ pb: 1.5 }}>
                            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Paternity Leave</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{leaveBalance.paternity?.remaining || 0}</Box>
                            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                {leaveBalance.paternity?.taken || 0} taken of 14 days
                            </Box>
                        </CardContent>
                    </Card>
                </Box>
            )}

            {/* Leave Requests Tabs */}
            <Tabs defaultValue="my-requests">
                <TabsList>
                    <TabsTrigger value="my-requests">My Requests</TabsTrigger>
                    <TabsTrigger value="pending-approval">Pending Approval</TabsTrigger>
                    <TabsTrigger value="all-requests">All Requests</TabsTrigger>
                </TabsList>

                <TabsContent value="my-requests">
                    <LeaveRequestsList
                        requests={myRequests || []}
                        showActions={false}
                        onSelect={setSelectedRequest}
                    />
                </TabsContent>

                <TabsContent value="pending-approval">
                    <LeaveRequestsList
                        requests={allRequests?.filter(r => r.status === 'pending') || []}
                        showActions={true}
                    />
                </TabsContent>

                <TabsContent value="all-requests">
                    <LeaveRequestsList
                        requests={allRequests || []}
                        showActions={false}
                    />
                </TabsContent>
            </Tabs>

            <CreateLeaveRequestDialog open={requestDialogOpen} onOpenChange={setRequestDialogOpen} />
        </Box>
    );
}

function LeaveRequestsList({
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
        await approveMutation.mutateAsync(requestId);
        toast.success('Leave request approved');
    };

    const handleReject = async () => {
        if (selectedRequest && rejectReason) {
            await rejectMutation.mutateAsync({
                requestId: selectedRequest.id,
                reason: rejectReason
            });
            toast.success('Leave request rejected');
            setRejectDialogOpen(false);
            setRejectReason('');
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
                                    onClick={() => onSelect?.(request)}
                                >
                                    <Box sx={{ flex: 1 }}>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                                            <Box component="h4" sx={{ fontWeight: 600 }}>
                                                {request.staff?.users?.profiles?.full_name}
                                            </Box>
                                            <Badge variant={
                                                request.status === 'approved' ? 'default' :
                                                    request.status === 'rejected' ? 'destructive' :
                                                        'secondary'
                                            }>
                                                {request.status}
                                            </Badge>
                                            <Badge variant="outline">{request.leave_type}</Badge>
                                        </Box>
                                        <Box sx={{ fontSize: '0.875rem', color: 'text.secondary', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                                <CalendarTodayIcon sx={{ height: 16, width: 16 }} />
                                                {format(new Date(request.start_date), 'MMM dd, yyyy')} -
                                                {format(new Date(request.end_date), 'MMM dd, yyyy')}
                                                <Box component="span" sx={{ ml: 1 }}>({request.days_count} days)</Box>
                                            </Box>
                                            <div>{request.reason}</div>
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
                                                    handleApprove(request.id);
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
                        <Button variant="destructive" onClick={handleReject} disabled={!rejectReason}>
                            Reject Request
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

function CreateLeaveRequestDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
    const { user } = useAuth();
    const [formData, setFormData] = useState({
        leave_type: 'annual' as LeaveType,
        start_date: '',
        end_date: '',
        reason: '',
    });

    const createMutation = useCreateLeaveRequest();

    const handleSubmit = async () => {
        await createMutation.mutateAsync({
            staff_id: user?.staff_id || '',
            ...formData,
        });
        toast.success('Leave request submitted successfully');
        onOpenChange(false);
        setFormData({ leave_type: 'annual', start_date: '', end_date: '', reason: '' });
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
                                <SelectItem value="unpaid">Unpaid Leave</SelectItem>
                                <SelectItem value="compassionate">Compassionate Leave</SelectItem>
                                <SelectItem value="study">Study Leave</SelectItem>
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
                        onClick={handleSubmit}
                        disabled={!formData.start_date || !formData.end_date || !formData.reason}
                    >
                        Submit Request
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
