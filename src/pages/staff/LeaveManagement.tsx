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
        <div className="space-y-6 p-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold">Leave Management</h1>
                    <p className="text-muted-foreground">Manage staff leave requests and approvals</p>
                </div>
                <Button onClick={() => setRequestDialogOpen(true)}>
                    <AddIcon className="mr-2 h-4 w-4" />
                    Request Leave
                </Button>
            </div>

            {/* Leave Balance */}
            {leaveBalance && (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-sm font-medium">Annual Leave</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{leaveBalance.annual?.remaining || 0}</div>
                            <p className="text-xs text-muted-foreground">
                                {leaveBalance.annual?.taken || 0} taken of 21 days
                            </p>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-sm font-medium">Sick Leave</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{leaveBalance.sick?.remaining || 0}</div>
                            <p className="text-xs text-muted-foreground">
                                {leaveBalance.sick?.taken || 0} taken of 14 days
                            </p>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-sm font-medium">Maternity Leave</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{leaveBalance.maternity?.remaining || 0}</div>
                            <p className="text-xs text-muted-foreground">
                                {leaveBalance.maternity?.taken || 0} taken of 90 days
                            </p>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-sm font-medium">Paternity Leave</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{leaveBalance.paternity?.remaining || 0}</div>
                            <p className="text-xs text-muted-foreground">
                                {leaveBalance.paternity?.taken || 0} taken of 14 days
                            </p>
                        </CardContent>
                    </Card>
                </div>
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
        </div>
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
                <CardContent className="pt-6">
                    <div className="space-y-3">
                        {requests.length === 0 ? (
                            <div className="text-center py-8 text-muted-foreground">
                                No leave requests found
                            </div>
                        ) : (
                            requests.map((request) => (
                                <div
                                    key={request.id}
                                    className="flex items-start justify-between p-4 rounded-lg border"
                                    onClick={() => onSelect?.(request)}
                                >
                                    <div className="flex-1">
                                        <div className="flex items-center gap-2 mb-2">
                                            <h4 className="font-semibold">
                                                {request.staff?.users?.profiles?.full_name}
                                            </h4>
                                            <Badge variant={
                                                request.status === 'approved' ? 'default' :
                                                    request.status === 'rejected' ? 'destructive' :
                                                        'secondary'
                                            }>
                                                {request.status}
                                            </Badge>
                                            <Badge variant="outline">{request.leave_type}</Badge>
                                        </div>
                                        <div className="text-sm text-muted-foreground space-y-1">
                                            <div className="flex items-center gap-2">
                                                <CalendarTodayIcon className="h-4 w-4" />
                                                {format(new Date(request.start_date), 'MMM dd, yyyy')} -
                                                {format(new Date(request.end_date), 'MMM dd, yyyy')}
                                                <span className="ml-2">({request.days_count} days)</span>
                                            </div>
                                            <div>{request.reason}</div>
                                            {request.rejection_reason && (
                                                <div className="text-red-600">
                                                    Rejection reason: {request.rejection_reason}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    {showActions && request.status === 'pending' && (
                                        <div className="flex gap-2">
                                            <Button
                                                size="sm"
                                                variant="default"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleApprove(request.id);
                                                }}
                                            >
                                                <CheckIcon className="mr-2 h-4 w-4" />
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
                                                <CloseIcon className="mr-2 h-4 w-4" />
                                                Reject
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                </CardContent>
            </Card>

            <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Reject Leave Request</DialogTitle>
                        <DialogDescription>Please provide a reason for rejection</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <Label>Rejection Reason *</Label>
                            <Textarea
                                value={rejectReason}
                                onChange={(e) => setRejectReason(e.target.value)}
                                placeholder="Explain why this request is being rejected"
                                rows={4}
                            />
                        </div>
                    </div>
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
                <div className="space-y-4">
                    <div className="space-y-2">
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
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>Start Date *</Label>
                            <Input
                                type="date"
                                value={formData.start_date}
                                onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>End Date *</Label>
                            <Input
                                type="date"
                                value={formData.end_date}
                                onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                            />
                        </div>
                    </div>
                    <div className="space-y-2">
                        <Label>Reason *</Label>
                        <Textarea
                            value={formData.reason}
                            onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                            placeholder="Please provide a detailed reason for your leave request"
                            rows={4}
                        />
                    </div>
                </div>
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
