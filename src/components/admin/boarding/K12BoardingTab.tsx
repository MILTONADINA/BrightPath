/**
 * K-12 Boarding Management Tab
 * Complete implementation with dormitory management and exeat approval workflow
 */

import { useState } from 'react';
import AddIcon from "@mui/icons-material/Add";
import Box from "@mui/material/Box";
import BusinessIcon from "@mui/icons-material/Business";
import CheckIcon from "@mui/icons-material/Check";
import CircularProgress from "@mui/material/CircularProgress";
import CloseIcon from "@mui/icons-material/Close";
import DescriptionIcon from "@mui/icons-material/Description";
import PeopleIcon from "@mui/icons-material/People";
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
    useDormitories,
    useBedAllocations,
    useExeatRequests,
    useApproveExeat,
    useRejectExeat,
    Dormitory,
} from '@/hooks/useBoarding';
import { useAuth } from '@/contexts/AuthContext';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { AddDormitoryDialog } from './AddDormitoryDialog';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { format } from 'date-fns';

interface ExeatRequest {
    id: string;
    student_id: string;
    start_date: string;
    end_date: string;
    reason: string;
    status: string;
    student?: {
        first_name: string;
        last_name: string;
        admission_number: string;
    };
}

export function K12BoardingTab() {
    const { user } = useAuth();
    
    // Dialog states
    const [addDormitoryOpen, setAddDormitoryOpen] = useState(false);
    const [editingDormitory, setEditingDormitory] = useState<Dormitory | null>(null);
    const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
    const [selectedExeat, setSelectedExeat] = useState<ExeatRequest | null>(null);
    const [rejectionReason, setRejectionReason] = useState('');

    // Data hooks
    const { data: dormitories, isLoading: dormitoriesLoading } = useDormitories();
    const { data: allocations } = useBedAllocations();
    const { data: exeatRequests, isLoading: exeatsLoading } = useExeatRequests('pending');
    
    // Mutations
    const approveMutation = useApproveExeat();
    const rejectMutation = useRejectExeat();

    // Calculate occupancy
    const getOccupancy = (dormId: string) => {
        const dormAllocations = allocations?.filter((a) => {
            // Check if allocation belongs to this dormitory via room
            return a.room?.dormitory_id === dormId;
        });
        return dormAllocations?.length || 0;
    };

    // Handlers
    const handleEditDormitory = (dormitory: Dormitory) => {
        setEditingDormitory(dormitory);
        setAddDormitoryOpen(true);
    };

    const handleCloseDormitoryDialog = () => {
        setAddDormitoryOpen(false);
        setEditingDormitory(null);
    };

    const handleApproveExeat = async (exeat: ExeatRequest) => {
        if (!user?.id) return;
        await approveMutation.mutateAsync({
            id: exeat.id,
            approved_by: user.id,
        });
    };

    const handleOpenRejectDialog = (exeat: ExeatRequest) => {
        setSelectedExeat(exeat);
        setRejectionReason('');
        setRejectDialogOpen(true);
    };

    const handleConfirmReject = async () => {
        if (!selectedExeat || !rejectionReason.trim()) return;
        await rejectMutation.mutateAsync({
            id: selectedExeat.id,
            rejection_reason: rejectionReason.trim(),
        });
        setRejectDialogOpen(false);
        setSelectedExeat(null);
        setRejectionReason('');
    };

    return (
        <Box sx={{ display: 'grid', gap: 3 }}>
            {/* Stats Cards */}
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' } }}>
                <Card sx={{ p: 3 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Box sx={{ p: 1.5, bgcolor: 'primary.main', opacity: 0.1, borderRadius: '50%' }}>
                            <BusinessIcon sx={{ height: 24, width: 24, color: 'primary.main' }} />
                        </Box>
                        <Box>
                            <Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Total Dormitories</Box>
                            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{dormitories?.length || 0}</Box>
                        </Box>
                    </Box>
                </Card>
                <Card sx={{ p: 3 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Box sx={{ p: 1.5, bgcolor: 'success.main', opacity: 0.1, borderRadius: '50%' }}>
                            <PeopleIcon sx={{ height: 24, width: 24, color: 'success.main' }} />
                        </Box>
                        <Box>
                            <Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Occupied Beds</Box>
                            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{allocations?.length || 0}</Box>
                        </Box>
                    </Box>
                </Card>
                <Card sx={{ p: 3 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <Box sx={{ p: 1.5, bgcolor: 'warning.main', opacity: 0.1, borderRadius: '50%' }}>
                            <DescriptionIcon sx={{ height: 24, width: 24, color: 'warning.main' }} />
                        </Box>
                        <Box>
                            <Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Pending Exeat Requests</Box>
                            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{exeatRequests?.length || 0}</Box>
                        </Box>
                    </Box>
                </Card>
            </Box>

            {/* Dormitories List */}
            <Card sx={{ p: 3 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Box component="h2" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Dormitories</Box>
                    <Button onClick={() => setAddDormitoryOpen(true)}>
                        <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                        Add Dormitory
                    </Button>
                </Box>

                {dormitoriesLoading ? (
                    <LoadingSpinner />
                ) : dormitories?.length === 0 ? (
                    <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                        <BusinessIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                        <Box component="p" sx={{ mb: 2 }}>No dormitories created yet</Box>
                        <Button variant="outline" onClick={() => setAddDormitoryOpen(true)}>
                            <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                            Create First Dormitory
                        </Button>
                    </Box>
                ) : (
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Name</TableHead>
                                <TableHead>Gender</TableHead>
                                <TableHead>Capacity</TableHead>
                                <TableHead>Occupied</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {dormitories?.map((dorm) => {
                                const occupied = getOccupancy(dorm.id);
                                const capacity = dorm.capacity || 0;
                                const isFull = capacity > 0 && occupied >= capacity;
                                
                                return (
                                    <TableRow key={dorm.id}>
                                        <TableCell sx={{ fontWeight: 500 }}>{dorm.name}</TableCell>
                                        <TableCell>
                                            <Badge variant="outline">
                                                {dorm.gender === 'male' ? 'Boys' :
                                                 dorm.gender === 'female' ? 'Girls' :
                                                 dorm.gender === 'mixed' ? 'Mixed' : '-'}
                                            </Badge>
                                        </TableCell>
                                        <TableCell>{capacity || '-'}</TableCell>
                                        <TableCell>
                                            <Badge variant={isFull ? 'destructive' : 'secondary'}>
                                                {occupied}{capacity ? `/${capacity}` : ''}
                                            </Badge>
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant={dorm.is_active ? 'default' : 'secondary'}>
                                                {dorm.is_active ? 'Active' : 'Inactive'}
                                            </Badge>
                                        </TableCell>
                                        <TableCell sx={{ textAlign: 'right' }}>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => handleEditDormitory(dorm)}
                                            >
                                                Edit
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                )}
            </Card>

            {/* Pending Exeat Requests */}
            <Card sx={{ p: 3 }}>
                <Box component="h2" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 2 }}>Pending Exeat Requests</Box>

                {exeatsLoading ? (
                    <LoadingSpinner />
                ) : exeatRequests?.length === 0 ? (
                    <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                        <DescriptionIcon sx={{ height: 40, width: 40, mx: 'auto', mb: 1, opacity: 0.5 }} />
                        <Box component="p">No pending exeat requests</Box>
                    </Box>
                ) : (
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Student</TableHead>
                                <TableHead>From</TableHead>
                                <TableHead>To</TableHead>
                                <TableHead>Reason</TableHead>
                                <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {exeatRequests?.slice(0, 10).map((request) => {
                                const studentName = request.student
                                    ? `${request.student.first_name} ${request.student.last_name}`
                                    : 'Unknown Student';
                                    
                                return (
                                    <TableRow key={request.id}>
                                        <TableCell>
                                            <Box>
                                                <Box component="p" sx={{ fontWeight: 500 }}>{studentName}</Box>
                                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                                                    {request.student?.admission_number}
                                                </Box>
                                            </Box>
                                        </TableCell>
                                        <TableCell>
                                            {format(new Date(request.start_date), 'MMM dd, yyyy')}
                                        </TableCell>
                                        <TableCell>
                                            {format(new Date(request.end_date), 'MMM dd, yyyy')}
                                        </TableCell>
                                        <TableCell sx={{ maxWidth: 'xs', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {request.reason}
                                        </TableCell>
                                        <TableCell sx={{ textAlign: 'right' }}>
                                            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                                                <Button
                                                    size="sm"
                                                    variant="default"
                                                    onClick={() => handleApproveExeat(request)}
                                                    disabled={approveMutation.isPending}
                                                >
                                                    {approveMutation.isPending ? (
                                                        <CircularProgress sx={{ height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
                                                    ) : (
                                                        <>
                                                            <CheckIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                                                            Approve
                                                        </>
                                                    )}
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant="destructive"
                                                    onClick={() => handleOpenRejectDialog(request)}
                                                    disabled={rejectMutation.isPending}
                                                >
                                                    <CloseIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                                                    Deny
                                                </Button>
                                            </Box>
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                )}
            </Card>

            {/* Add/Edit Dormitory Dialog */}
            <AddDormitoryDialog
                open={addDormitoryOpen}
                onOpenChange={handleCloseDormitoryDialog}
                dormitory={editingDormitory}
            />

            {/* Reject Exeat Dialog */}
            <AlertDialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Reject Exeat Request</AlertDialogTitle>
                        <AlertDialogDescription>
                            Please provide a reason for rejecting this exeat request.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <Box sx={{ py: 2 }}>
                        <Label htmlFor="rejection-reason">Reason for Rejection *</Label>
                        <Textarea
                            id="rejection-reason"
                            placeholder="Enter the reason for rejection..."
                            value={rejectionReason}
                            onChange={(e) => setRejectionReason(e.target.value)}
                            rows={3}
                            sx={{ mt: 1 }}
                        />
                    </Box>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={handleConfirmReject}
                            disabled={!rejectionReason.trim() || rejectMutation.isPending}
                            sx={{ bgcolor: 'error.main', color: 'error.contrastText', '&:hover': { bgcolor: 'error.dark' } }}
                        >
                            {rejectMutation.isPending ? 'Rejecting...' : 'Reject Request'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </Box>
    );
}
