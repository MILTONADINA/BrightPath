/**
 * Staff Leave Management Page
 *
 * Complete leave request workflow and management
 */

import { useMemo, useState } from 'react';

import AddIcon from "@mui/icons-material/Add";
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
    useLeaveRequests,
    useStaffLeaveBalance,
} from '@/hooks/queries/useStaff';
import { useTeacherStaffId } from '@/hooks/useTeacherPortal';
import Box from "@mui/material/Box";
import { ErrorState } from '@/components/shared/ErrorState';
import {
    LeaveRequestsList,
    CreateLeaveRequestDialog,
    type LeaveRequest,
} from './LeaveManagementComponents';

export function StaffLeaveManagementPage() {
    const [requestDialogOpen, setRequestDialogOpen] = useState(false);
    const [selectedRequest, setSelectedRequest] = useState<LeaveRequest | null>(null);
    // Resolve the CALLER's own staff PK (staff.id) from their auth user id via
    // GET /staff/by-user/:userId. The Supabase `user` has no `staff_id`, so the
    // "My Requests" tab must scope by this resolved id, not a non-existent field.
    const { data: staffId, error: staffError, refetch: refetchStaff } = useTeacherStaffId();

    const { data: allRequests, error: allError, refetch: refetchAll } = useLeaveRequests({});
    const { data: myRequests, error: mineError, refetch: refetchMine } = useLeaveRequests({ staffId: staffId ?? undefined });
    const { data: leaveBalance, error: balanceError, refetch: refetchBalance } = useStaffLeaveBalance(staffId || '', new Date().getFullYear());

    // Backend GET /staff/leave/balance/:staffId returns staff_leave_balances[]
    // (one row per leave_type), not a keyed object — so the cards previously
    // read undefined and always rendered 0. Reshape into a keyed map, renaming
    // remaining_days→remaining, used_days→taken, total_days→total.
    const balanceByType = useMemo(() => {
        const rows = (Array.isArray(leaveBalance) ? leaveBalance : []) as Array<{
            leave_type: string;
            remaining_days?: number;
            used_days?: number;
            total_days?: number;
        }>;
        return rows.reduce<Record<string, { remaining: number; taken: number; total: number }>>((acc, r) => {
            acc[r.leave_type] = {
                remaining: r.remaining_days ?? 0,
                taken: r.used_days ?? 0,
                total: r.total_days ?? 0,
            };
            return acc;
        }, {});
    }, [leaveBalance]);

    const readError = staffError || allError || mineError || balanceError;
    // INV-TRUTH-001: failed leave reads are unavailable, not empty requests/zero balances.
    if (readError) return <ErrorState error={readError} retry={() => { void refetchStaff(); void refetchAll(); if (staffId) { void refetchMine(); void refetchBalance(); } }} />;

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
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', md: 'repeat(4, 1fr)' }, gap: 2 }}>
                    <Card>
                        <CardHeader sx={{ pb: 1.5 }}>
                            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Annual Leave</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{balanceByType.annual?.remaining || 0}</Box>
                            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                {balanceByType.annual?.taken || 0} taken of 21 days
                            </Box>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader sx={{ pb: 1.5 }}>
                            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Sick Leave</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{balanceByType.sick?.remaining || 0}</Box>
                            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                {balanceByType.sick?.taken || 0} taken of 14 days
                            </Box>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader sx={{ pb: 1.5 }}>
                            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Maternity Leave</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{balanceByType.maternity?.remaining || 0}</Box>
                            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                {balanceByType.maternity?.taken || 0} taken of 90 days
                            </Box>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader sx={{ pb: 1.5 }}>
                            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Paternity Leave</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{balanceByType.paternity?.remaining || 0}</Box>
                            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                {balanceByType.paternity?.taken || 0} taken of 14 days
                            </Box>
                        </CardContent>
                    </Card>
                </Box>
            )}

            {/* Selected Request Details */}
            {selectedRequest && (
                <Card>
                    <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                        <CardTitle sx={{ fontSize: '1rem', fontWeight: 600 }}>
                            Request Details — {selectedRequest.leave_type}
                        </CardTitle>
                        <Button variant="ghost" size="sm" onClick={() => setSelectedRequest(null)}>Close</Button>
                    </CardHeader>
                    <CardContent>
                        <Box component="p" sx={{ fontSize: '0.875rem' }}>
                            {selectedRequest.start_date} → {selectedRequest.end_date}
                            {selectedRequest.days_count != null && ` (${selectedRequest.days_count} days)`}
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
                            Status: {selectedRequest.status}
                            {selectedRequest.reason ? ` • ${selectedRequest.reason}` : ''}
                        </Box>
                    </CardContent>
                </Card>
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
                        requests={staffId ? (myRequests || []) : []}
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
